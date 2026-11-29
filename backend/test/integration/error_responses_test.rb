require "test_helper"

class ErrorResponsesTest < ActionDispatch::IntegrationTest
  HEADERS = [ "Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options" ].freeze
  SECURE = [ "default-src 'none'; frame-ancestors 'none'", "nosniff", "DENY" ].freeze

  before do
    @config = Rails.application.env_config.slice("action_dispatch.show_exceptions", "action_dispatch.show_detailed_exceptions")
    Rails.application.env_config.merge!("action_dispatch.show_exceptions" => :all, "action_dispatch.show_detailed_exceptions" => false)
  end
  after { Rails.application.env_config.merge!(@config) }

  it "rota que não existe responde 404 em JSON, com os cabeçalhos de segurança" do
    get "/api/nao-existe"

    assert_response :not_found
    _(response.parsed_body).must_equal({ "error" => { "status" => 404, "message" => "Não encontrado." } })
    _(response.headers.values_at(*HEADERS)).must_equal SECURE
  end

  it "erro inesperado responde 500 em JSON, sem detalhe interno, com os cabeçalhos de segurança" do
    Api::SessionsController.any_instance.stubs(:show).raises(RuntimeError, "detalhe interno")
    get api_session_path

    assert_response :internal_server_error
    _(response.parsed_body).must_equal({ "error" => { "status" => 500, "message" => "Algo deu errado. Tente de novo em instantes." } })
    _(response.headers.values_at(*HEADERS)).must_equal SECURE
  end

  it "pedido com a URL quebrada responde 400 em JSON" do
    get "#{api_session_path}?nome=%FF"

    assert_response :bad_request
    _(response.parsed_body).must_equal({ "error" => { "status" => 400, "message" => "Pedido inválido." } })
  end
end
