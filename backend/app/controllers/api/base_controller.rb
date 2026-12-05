# Base da API do front: JSON no prefixo /api, no mesmo domínio do site (escopo 5.6).
class Api::BaseController < ApplicationController
  include ActionController::Cookies
  include ActionController::RequestForgeryProtection
  include Authentication

  # Todo pedido que muda algo precisa do token CSRF no cabeçalho X-CSRF-Token (ADR 0008).
  protect_from_forgery with: :exception
  # Os parâmetros vêm soltos no JSON, sem a cópia aninhada que o Rails faria.
  wrap_parameters false

  # O Postgres e o bcrypt recusam o caractere nulo (\u0000): pedido com ele volta 400.
  before_action :reject_null_bytes
  before_action :reject_other_origin

  rescue_from ActiveRecord::RecordNotFound, with: :not_found
  rescue_from ActionController::InvalidAuthenticityToken, with: :stale_page
  rescue_from ActionDispatch::Http::Parameters::ParseError, ActionController::ParameterMissing, with: :bad_request
  rescue_from ActiveRecord::RecordInvalid do |error|
    render_error(:unprocessable_content, "Confira os campos.", error.record.errors.to_hash)
  end

  private

  # Erro no formato da API: { error: { status, message, fields } }. fields tem as
  # mensagens de cada campo do formulário, quando houver.
  def render_error(status, message, fields = nil)
    error = { status: Rack::Utils.status_code(status), message:, fields: }.compact
    render json: { error: }, status:
  end

  def not_found = render_error(:not_found, "Não encontrado.")

  def require_switch(name)
    message = GameSettings.off_message(name)
    render_error(:service_unavailable, message) if message
  end

  def bad_request = render_error(:bad_request, "Pedido inválido.")

  def reject_null_bytes
    bad_request if null_byte?(request.params)
  end

  def null_byte?(value)
    case value
    when String then value.include?("\u0000")
    when Hash then value.any? { |key, item| null_byte?(key) || null_byte?(item) }
    when Array then value.any? { |item| null_byte?(item) }
    else false
    end
  end

  def stale_page = render_error(:forbidden, "A página ficou velha. Recarregue e tente de novo.")

  def reject_other_origin
    origin = request.origin
    return if request.get? || request.head? || origin.blank?

    render_error(:forbidden, "Pedido de outro site.") unless [ URI(Rails.configuration.x.app_url).host, request.host ].include?(URI(origin).host)
  rescue URI::InvalidURIError
    render_error(:forbidden, "Pedido de outro site.")
  end

  # Número inteiro que vem do cliente (texto ou número, em base 10), ou nil. Lista, hash e
  # texto que não é número viram nil, em vez de erro 500 (GXP-110).
  def integer_param(value)
    Integer(value.to_s, 10, exception: false) if value.is_a?(String) || value.is_a?(Integer)
  end

  def date_param(value)
    Date.iso8601(value) if value.is_a?(String) && value.size <= 10
  rescue Date::Error
    nil
  end

  # O catálogo é público e muda pouco: a CDN guarda a resposta por 1 hora e, depois disso,
  # entrega a cópia velha por até 30 dias enquanto busca a nova por trás. Assim quem volta
  # depois de dias não espera o servidor acordar (uns 4 s). O navegador guarda por 5
  # minutos. O ETag muda com a versão dos dados e com os filtros. Devolve true se precisa
  # responder.
  def catalog_stale?
    expires_in 5.minutes, public: true, "s-maxage": 1.hour.to_i, stale_while_revalidate: 30.days.to_i
    stale?(etag: [ snapshot.version, request.query_string ], public: true)
  end

  def render_catalog(data)
    render json: { data:, meta: { version: snapshot.version } } if catalog_stale?
  end

  def snapshot = Catalog::Snapshot.current
end
