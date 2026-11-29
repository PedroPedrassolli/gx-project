require "test_helper"

class Api::SessionsControllerTest < ActionDispatch::IntegrationTest
  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "13-17") }

  before { user }

  def log_in(email: user.email, password: "duelista123")
    post api_session_path, params: { email:, password: }, as: :json
  end

  describe "GET /api/session" do
    it "sem login, devolve usuário nulo e o token CSRF" do
      get api_session_path

      assert_response :success
      _(response.parsed_body["user"]).must_be_nil
      _(response.parsed_body["csrf_token"]).wont_be_empty
    end

    it "com login, devolve o usuário, sem a senha" do
      log_in
      Economy::Ledger.post!(user, 154, reason: "duel", key: "partida:1")
      get api_session_path

      _(response.parsed_body["user"]).must_equal({ "id" => user.id, "email" => "jaden@example.com", "email_verified" => false,
                                                   "nickname" => "JadenYuki", "age_group" => "13-17", "role" => "player",
                                                   "level" => 1, "dp" => 154, "avatar" => nil })
      _(response.parsed_body["duel"]).must_be_nil
    end

    it "no meio de um duelo, diz qual é a partida e a sala: o front oferece a volta à mesa" do
      room = Room.create!(owner: user, code: "ABC234", status: "dueling")
      room.players.create!(user:, seat: 0)
      match = Match.create!(room:, banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
      log_in
      get api_session_path

      _(response.parsed_body["duel"]).must_equal({ "match_id" => match.id, "room_code" => "ABC234" })
      match.update!(status: "finished")
      get api_session_path
      _(response.parsed_body["duel"]).must_be_nil
    end

    it "numa sala, diz o código, se é o dono e o estado; a sala parada há 24 horas não conta" do
      room = Room.create!(owner: user, code: "ABC234")
      room.players.create!(user:, seat: 0)
      log_in
      get api_session_path

      _(response.parsed_body["room"]).must_equal({ "code" => "ABC234", "owner" => true, "status" => "waiting" })
      room.update_columns(updated_at: 25.hours.ago)
      get api_session_path
      _(response.parsed_body["room"]).must_be_nil
    end

    it "no duelo contra personagem, a partida vem sem sala" do
      match = Match.create!(banlist: false, destiny_draw: true, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
      match.players.create!(team: 0, seat: 0, user:, deck: {})
      match.players.create!(team: 1, seat: 1, character: "chumley", deck: {})
      log_in
      get api_session_path

      _(response.parsed_body["duel"]).must_equal({ "match_id" => match.id, "room_code" => nil })
    end
  end

  describe "POST /api/session" do
    it "entra com e-mail e senha, sem diferenciar maiúsculas no e-mail" do
      log_in(email: " JADEN@example.com")

      assert_response :created
      _(response.parsed_body["user"]["nickname"]).must_equal "JadenYuki"
      _(user.sessions.count).must_equal 1
      _(Array(response.headers["Set-Cookie"]).join("\n")).must_match(/session_id=.*; httponly; samesite=lax/i)
    end

    it "conta banida não entra: diz até quando e o motivo, só com a senha certa; depois do prazo, entra" do
      until_time = 30.days.from_now.end_of_day
      user.update!(banned_at: Time.current, banned_until: until_time, ban_reason: "Spam no chat")
      log_in
      assert_equal [ 403, "Sua conta está suspensa até #{until_time.strftime('%d/%m/%Y')}. Motivo: Spam no chat." ],
                   [ response.status, response.parsed_body.dig("error", "message") ]
      user.update!(banned_until: nil)
      log_in
      assert_equal "Sua conta está suspensa por tempo indeterminado. Motivo: Spam no chat.", response.parsed_body.dig("error", "message")
      log_in(password: "errada")
      assert_equal 401, response.status

      user.update!(banned_until: until_time)
      travel_to(until_time + 1.minute) { log_in }
      assert_equal 201, response.status
    end

    it "não conta se o erro foi no e-mail ou na senha, e o login recusado vai para o log sem o e-mail" do
      Rails.logger.expects(:warn).with("Login recusado.").twice
      log_in(password: "errada123")
      wrong_password = response.parsed_body

      log_in(email: "ninguem@example.com")

      assert_response :unauthorized
      _(response.parsed_body).must_equal wrong_password
      _(response.parsed_body["error"]["message"]).must_equal "E-mail ou senha incorretos."
    end
  end

  describe "DELETE /api/session" do
    it "sai: apaga a sessão e o cookie" do
      log_in
      delete api_session_path

      assert_response :no_content
      _(Session.count).must_equal 0
      get api_session_path
      _(response.parsed_body["user"]).must_be_nil
    end

    it "sem login, não faz nada" do
      delete api_session_path

      assert_response :no_content
    end
  end

  describe "pedido estranho" do
    it "JSON quebrado volta 400, com a mensagem da API" do
      post api_session_path, params: "{", headers: { "CONTENT_TYPE" => "application/json" }

      assert_response :bad_request
      _(response.parsed_body["error"]["message"]).must_equal "Pedido inválido."
    end

    it "caractere nulo em qualquer campo volta 400 (o banco e o bcrypt não aceitam)" do
      log_in(password: "duelista\u0000123")

      assert_response :bad_request
    end
  end

  describe "validade" do
    it "a sessão vale 90 dias: depois disso, é preciso entrar de novo" do
      log_in
      travel(91.days) { get api_session_path }

      _(response.parsed_body["user"]).must_be_nil
    end

    it "o login apaga as sessões vencidas da conta" do
      user.sessions.create!(created_at: 100.days.ago)
      log_in

      _(user.sessions.count).must_equal 1
    end

    it "o cookie vence junto com a sessão" do
      freeze_time do
        log_in

        expires = 90.days.from_now.httpdate
        _(Array(response.headers["Set-Cookie"]).join("\n")).must_include "expires=#{expires}"
      end
    end
  end

  describe "CSRF" do
    before { Api::BaseController.allow_forgery_protection = true }
    after { Api::BaseController.allow_forgery_protection = false }

    it "recusa pedido que muda algo sem o token" do
      log_in

      assert_response :forbidden
      _(response.parsed_body["error"]["message"]).must_equal "A página ficou velha. Recarregue e tente de novo."
    end

    it "aceita com o token que veio em GET /api/session" do
      get api_session_path
      token = response.parsed_body["csrf_token"]
      post api_session_path, params: { email: user.email, password: "duelista123" }, headers: { "X-CSRF-Token" => token }, as: :json

      assert_response :created
    end

    it "troca o token ao entrar e ao sair: o de antes não vale mais" do
      get api_session_path
      old_token = response.parsed_body["csrf_token"]
      post api_session_path, params: { email: user.email, password: "duelista123" }, headers: { "X-CSRF-Token" => old_token }, as: :json
      assert_response :created

      delete api_session_path, headers: { "X-CSRF-Token" => old_token }
      assert_response :forbidden

      get api_session_path
      delete api_session_path, headers: { "X-CSRF-Token" => response.parsed_body["csrf_token"] }
      assert_response :no_content
    end

    it "não cria cookie nas rotas do catálogo, que a CDN guarda" do
      get api_packs_path

      _(response.headers["Set-Cookie"]).must_be_nil
    end
  end
end
