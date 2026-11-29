module ErrorResponse
  MESSAGES = {
    400 => "Pedido inválido.",
    404 => "Não encontrado.",
    429 => "Muitas tentativas. Espere um pouco e tente de novo.",
    500 => "Algo deu errado. Tente de novo em instantes."
  }.freeze

  module_function

  def call(env)
    status = env["PATH_INFO"].to_s.delete_prefix("/").to_i
    rack(status.between?(400, 599) ? status : 500)
  end

  def rack(status)
    message = MESSAGES.fetch(status) { MESSAGES[status < 500 ? 400 : 500] }
    headers = Rails.application.config.action_dispatch.default_headers.transform_keys(&:downcase)
    [ status, headers.merge("content-type" => "application/json; charset=utf-8"), [ { error: { status:, message: } }.to_json ] ]
  end
end
