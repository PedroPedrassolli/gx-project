require "test_helper"

class Api::SwitchesTest < ActionDispatch::IntegrationTest
  let(:admin) { User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin") }
  let(:jaden) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }

  def turn_off(key, message = "Arrumando #{key}")
    GameSettings.update!(key, { "enabled" => false, "message" => message }, admin:, reason: "Teste", version: 0)
  end

  def log_in = post(api_session_path, params: { email: jaden.email, password: "duelista123" }, as: :json)

  def error = [ response.status, response.parsed_body.dig("error", "message") ]

  it "com o interruptor desligado, comprar, trocar código, converter, duelar contra personagem, criar sala e se cadastrar voltam 503 com a mensagem" do
    %w[shop characters rooms sign_up].each { |key| turn_off(key) }
    post api_registrations_path, params: { email: "novo@example.com" }, as: :json
    assert_equal [ 503, "Arrumando sign_up" ], error

    log_in
    [ purchases_api_shop_path, codes_api_shop_path, conversions_api_shop_path ].each do |path|
      post path, as: :json
      assert_equal [ 503, "Arrumando shop" ], error, path
    end
    post duels_api_character_path("chumley"), params: { deck_id: 1 }, as: :json
    assert_equal [ 503, "Arrumando characters" ], error
    post api_rooms_path, as: :json
    assert_equal [ 503, "Arrumando rooms" ], error
  end

  it "a sessão diz o que está em manutenção, até para quem não entrou; a loja continua aberta para ver" do
    turn_off("shop")
    get api_session_path
    assert_equal({ "shop" => "Arrumando shop" }, response.parsed_body["maintenance"])

    log_in
    get api_shop_path
    assert_equal 200, response.status
  end
end
