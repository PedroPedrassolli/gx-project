require "test_helper"

class RackAttackTest < ActionDispatch::IntegrationTest
  before do
    @store = Rack::Attack.cache.store
    Rack::Attack.cache.store = ActiveSupport::Cache::MemoryStore.new
  end
  after { Rack::Attack.cache.store = @store }

  def log_in(email) = post(api_session_path, params: { email:, password: "errada123" }, as: :json)

  def signed_cookie(id)
    jar = ActionDispatch::Request.new(Rails.application.env_config.dup).cookie_jar
    jar.signed[:session_id] = id
    jar[:session_id]
  end

  def at_noon(&) = travel_to(Time.zone.local(2026, 11, 8, 12), &)

  it "barra o 6º login no mesmo e-mail dentro de 1 minuto, com mensagem em português" do
    at_noon do
      5.times { log_in("jaden@example.com") }
      _(response.status).must_equal 401

      log_in(" JADEN@example.com")
      _(response.status).must_equal 429
      _(response.parsed_body["error"]["message"]).must_equal "Muitas tentativas. Espere um pouco e tente de novo."

      log_in("outra.conta@example.com")
      _(response.status).must_equal 401
    end
  end

  it "conta o login no mesmo e-mail em qualquer formato de pedido" do
    at_noon do
      login = { email: "jaden@example.com", password: "errada123" }
      2.times { log_in(login[:email]) }
      2.times { post api_session_path, params: login }
      post api_session_path(login)
      _(response.status).must_equal 401

      [ -> { log_in(login[:email]) }, -> { post api_session_path, params: login }, -> { post api_session_path(login) } ].each do |attempt|
        attempt.call
        _(response.status).must_equal 429
      end
    end
  end

  it "responde 400 ao corpo do login que não dá para ler, sem quebrar o contador" do
    [ "{\"email\":\"\xFF\"}".b, "{\"email\":" ].each do |body|
      post api_session_path, params: body, headers: { "CONTENT_TYPE" => "application/json" }
      _(response.status).must_equal 400
    end
  end

  it "cada rota da API tem um endereço só: com outro final, o contador dela não veria o pedido" do
    routes = Rails.application.routes.routes.filter_map do |route|
      path = route.path.spec.to_s.delete_suffix("(.:format)")
      [ route.verb, path.gsub(/:\w+/, "1") ] if path.start_with?("/api/") && route.verb.present? && !path.end_with?("/export.:format")
    end

    found = routes.select do |verb, path|
      Rails.application.routes.recognize_path("#{path}.json", method: verb)
    rescue ActionController::RoutingError
      false
    end
    assert_operator routes.size, :>, 60
    assert_empty found
  end

  it "barra o 31º login do mesmo IP dentro de 1 minuto, em contas diferentes" do
    at_noon do
      30.times { |n| log_in("jogador#{n}@example.com") }
      _(response.status).must_equal 401

      log_in("mais.um@example.com")
      _(response.status).must_equal 429
    end
  end

  it "barra a 61ª medida de desempenho do mesmo IP dentro de 10 minutos" do
    at_noon do
      send = -> { post api_vitals_path, params: { route: "/cartas", device: "mobile", metrics: { LCP: 900 } }, as: :json }
      60.times { send.call }
      _(response.status).must_equal 204

      send.call
      _(response.status).must_equal 429
    end
  end

  it "conta pelo IP do jogador, que o Caddy manda no X-Real-IP" do
    at_noon do
      from = ->(ip, email) { post api_session_path, params: { email:, password: "errada123" }, headers: { "X-Real-IP" => ip }, as: :json }
      30.times { |n| from.call("200.1.1.1", "jogador#{n}@example.com") }
      from.call("200.1.1.1", "mais.um@example.com")
      _(response.status).must_equal 429

      from.call("200.2.2.2", "outro@example.com")
      _(response.status).must_equal 401
    end
  end

  it "reports: 3 por hora por IP sem login e 10 por hora por IP ao todo" do
    at_noon do
      send_report = -> { post api_bug_reports_path, params: { reason: "?" }, as: :json }
      3.times { send_report.call }
      _(response.status).must_equal 422
      send_report.call
      _(response.status).must_equal 429

      cookies["session_id"] = "inventado"
      send_report.call
      _(response.status).must_equal 429

      cookies["session_id"] = signed_cookie("conta-1")
      5.times { send_report.call }
      _(response.status).must_equal 422
      send_report.call
      _(response.status).must_equal 429
    end
  end

  it "barra a 6ª confirmação de senha do admin no mesmo minuto, e o admin tem limite próprio" do
    at_noon do
      5.times { post api_admin_confirmation_path, params: { password: "x" }, as: :json }
      _(response.status).must_equal 401

      post api_admin_confirmation_path, params: { password: "x" }, as: :json
      _(response.status).must_equal 429
      114.times { get api_admin_actions_path, as: :json }
      _(response.status).must_equal 401
      get api_admin_actions_path, as: :json
      _(response.status).must_equal 429
    end
  end

  it "barra o 11º cadastro do mesmo IP dentro de 1 hora" do
    at_noon do
      10.times { post api_registrations_path, params: { email: "x" }, as: :json }
      _(response.status).must_equal 422

      post api_registrations_path, params: { email: "y" }, as: :json
      _(response.status).must_equal 429
    end
  end

  it "barra o 6º pedido de troca de senha para o mesmo e-mail dentro de 1 hora" do
    at_noon do
      5.times { post api_password_path, params: { email: "jaden@example.com" }, as: :json }
      _(response.status).must_equal 202

      post api_password_path, params: { email: "Jaden@example.com" }, as: :json
      _(response.status).must_equal 429
    end
  end

  it "barra o 61º pedido de sala do mesmo IP dentro de 1 minuto" do
    at_noon do
      60.times { post api_rooms_path, as: :json }
      _(response.status).must_equal 401

      post join_api_room_path("ABC234"), as: :json
      _(response.status).must_equal 429
    end
  end

  it "barra o 11º código secreto e a 61ª compra do mesmo IP dentro de 1 minuto" do
    at_noon do
      10.times { post codes_api_shop_path, params: { code: "↑↑" }, as: :json }
      _(response.status).must_equal 401
      post codes_api_shop_path, params: { code: "↑↑" }, as: :json
      _(response.status).must_equal 429

      50.times { post purchases_api_shop_path, as: :json }
      _(response.status).must_equal 401
      post purchases_api_shop_path, as: :json
      _(response.status).must_equal 429
    end
  end

  it "barra a 241ª jogada e a 241ª consulta da mesa do mesmo IP, cada uma no seu contador" do
    at_noon do
      240.times { post responses_api_match_path(1), as: :json }
      post surrender_api_match_path(1), as: :json
      _(response.status).must_equal 429

      239.times { get api_match_path(1) }
      head api_match_path(1)
      _(response.status).must_equal 401
      get api_match_path(1)
      _(response.status).must_equal 429
    end
  end

  it "barra o 11º duelo contra personagem do mesmo IP dentro de 1 minuto: cada um liga a engine" do
    at_noon do
      10.times { post duels_api_character_path("chumley"), as: :json }
      _(response.status).must_equal 401
      post duels_api_character_path("chumley"), as: :json
      _(response.status).must_equal 429
    end
  end

  it "barra a 11ª cópia de deck de personagem do mesmo IP dentro de 1 minuto" do
    at_noon do
      10.times { post api_recipe_path("chumley"), as: :json }
      _(response.status).must_equal 401
      post api_recipe_path("chumley"), as: :json
      _(response.status).must_equal 429
    end
  end

  it "barra o 21º deck automático do mesmo IP dentro de 1 minuto" do
    at_noon do
      20.times { post build_api_decks_path }
      _(response.status).must_equal 401

      post build_api_decks_path
      _(response.status).must_equal 429
    end
  end

  it "barra a 61ª escrita de deck do mesmo IP dentro de 1 minuto, e a 11ª exportação da conta na hora" do
    at_noon do
      30.times { post validate_api_decks_path, as: :json }
      30.times { patch api_deck_path(1), as: :json }
      _(response.status).must_equal 401
      post import_api_decks_path, as: :json
      _(response.status).must_equal 429

      9.times { get export_api_me_path }
      head export_api_me_path
      _(response.status).must_equal 401
      get export_api_me_path
      _(response.status).must_equal 429
    end
  end

  it "barra o 6º reenvio da confirmação da mesma conta na hora, mesmo vindo de outro IP" do
    at_noon do
      cookies["session_id"] = signed_cookie("conta-1")
      5.times { |n| post api_email_verification_path, headers: { "X-Real-IP" => "200.1.1.#{n}" }, as: :json }
      _(response.status).must_equal 401

      post api_email_verification_path, headers: { "X-Real-IP" => "200.9.9.9" }, as: :json
      _(response.status).must_equal 429
    end
  end

  it "o 429 sai com os cabeçalhos de segurança da API" do
    at_noon do
      6.times { log_in("jaden@example.com") }

      _(response.status).must_equal 429
      _(response.headers.values_at("Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options"))
        .must_equal [ "default-src 'none'; frame-ancestors 'none'", "nosniff", "DENY" ]
    end
  end

  it "barra o 31º token do tempo real do mesmo IP dentro de 1 minuto" do
    at_noon do
      30.times { post api_realtime_token_path, as: :json }
      _(response.status).must_equal 401

      post api_realtime_token_path, as: :json
      _(response.status).must_equal 429
    end
  end

  it "toda rota que escreve tem limite por IP e por conta" do
    writes = Rails.application.routes.routes.filter_map do |route|
      path = route.path.spec.to_s.delete_suffix("(.:format)")
      [ route.verb, path.gsub(/:\w+/, "1") ] if path.start_with?("/api/") && route.verb.present? && route.verb != "GET"
    end

    missing = writes.uniq.reject do |verb, path|
      env = Rails.application.env_config.merge(
        Rack::MockRequest.env_for(path, method: verb, "HTTP_X_REAL_IP" => "200.1.1.1", input: "{}", "CONTENT_TYPE" => "application/json",
                                        "HTTP_COOKIE" => "session_id=#{CGI.escape(signed_cookie("conta-1"))}")
      )
      keys = Rack::Attack.throttles.values.filter_map { |throttle| throttle.block.call(Rack::Attack::Request.new(env)) }
      keys.include?("200.1.1.1") && keys.include?("conta-1")
    end

    assert_empty missing
  end

  it "barra a 6ª tentativa de apagar a conta em 10 minutos, pelo IP e pela conta" do
    at_noon do
      5.times { delete api_me_path, params: { password: "errada123" }, headers: { "X-Real-IP" => "200.1.1.1" }, as: :json }
      _(response.status).must_equal 401
      delete api_me_path, params: { password: "errada123" }, headers: { "X-Real-IP" => "200.1.1.1" }, as: :json
      _(response.status).must_equal 429

      cookies["session_id"] = signed_cookie("conta-1")
      5.times { |n| delete api_me_path, params: { password: "errada123" }, headers: { "X-Real-IP" => "200.2.2.#{n}" }, as: :json }
      delete api_me_path, params: { password: "errada123" }, headers: { "X-Real-IP" => "200.3.3.3" }, as: :json
      _(response.status).must_equal 429
    end
  end

  it "a 241ª escrita da mesma conta no minuto é barrada mesmo de outro IP, e o limite estourado vai para o log" do
    at_noon do
      cookies["session_id"] = signed_cookie("conta-1")
      240.times { |n| post seen_api_collection_path, headers: { "X-Real-IP" => "200.1.#{n / 200}.#{n % 200}" }, as: :json }
      _(response.status).must_equal 401

      Rails.logger.expects(:warn).with("Limite estourado (escritas por conta): POST /api/collection/seen")
      post seen_api_collection_path, headers: { "X-Real-IP" => "200.9.9.9" }, as: :json
      _(response.status).must_equal 429
    end
  end

  it "ignora corpo que não é JSON e deixa o Rails responder" do
    post api_session_path, params: "email=jaden", headers: { "Content-Type" => "text/plain" }

    _(response.status).must_equal 401
  end
end
