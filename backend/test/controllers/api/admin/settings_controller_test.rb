require "test_helper"

class Api::Admin::SettingsControllerTest < ActionDispatch::IntegrationTest
  let(:admin) { User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin") }

  def session_for(user)
    open_session.tap { |session| session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json }
  end

  def item(session, key) = session.response.parsed_body["data"].find { |row| row["key"] == key }

  def error(session) = [ session.response.status, session.response.parsed_body.dig("error", "message") ]

  it "lista os valores com o padrão e a versão; muda com motivo e versão; volta ao padrão" do
    session = session_for(admin)
    session.get api_admin_settings_path, as: :json
    assert_equal [ 75, 75, 0 ], [ item(session, "rarity_weights").dig("value", "common"), item(session, "rarity_weights").dig("default", "common"),
                                   item(session, "rarity_weights")["version"] ]

    weights = { common: 70, rare: 20, super_rare: 6, ultra_rare: 4 }
    session.put api_admin_setting_path("rarity_weights"), params: { value: weights, reason: "Evento", version: 0 }, as: :json
    assert_equal [ 200, 70, 1, "Crowler" ],
                 [ session.response.status, item(session, "rarity_weights").dig("value", "common"), *item(session, "rarity_weights").values_at("version", "changed_by") ]

    session.put api_admin_setting_path("rarity_weights"), params: { value: weights, reason: "Evento", version: 0 }, as: :json
    assert_equal [ 409, "Outro admin mudou este valor. Confira o valor de agora." ], error(session)
    session.put api_admin_setting_path("rarity_weights"), params: { value: weights.merge(common: 71), reason: "Evento", version: 1 }, as: :json
    assert_equal [ 422, "Os pesos precisam somar 100." ], error(session)

    session.delete api_admin_setting_path("rarity_weights"), params: { reason: "Fim do evento", version: 1 }, as: :json
    assert_equal [ 200, 75 ], [ session.response.status, item(session, "rarity_weights").dig("value", "common") ]
  end

  it "mudar pede motivo e a senha de novo depois de 15 minutos" do
    session = session_for(admin)
    session.put api_admin_setting_path("shop"), params: { value: { enabled: false, message: "x" }, reason: " ", version: 0 }, as: :json
    assert_equal [ 422, "Escreva o motivo." ], error(session)
    session.delete api_admin_setting_path("shop"), params: { reason: [ "Teste" ], version: [ 0 ] }, as: :json
    assert_equal [ 422, "Escreva o motivo." ], error(session)
    session.delete api_admin_setting_path("shop"), params: { reason: "x" * 501, version: 0 }, as: :json
    assert_equal [ 422, "O motivo pode ter até 500 caracteres." ], error(session)
    session.put api_admin_setting_path("nova"), params: { value: { enabled: false }, reason: "Teste", version: 0 }, as: :json
    assert_equal [ 422, "Valor desconhecido." ], error(session)

    travel 16.minutes do
      session.delete api_admin_setting_path("shop"), params: { reason: "Teste", version: 0 }, as: :json
      assert_equal 428, session.response.status
    end
  end
end
