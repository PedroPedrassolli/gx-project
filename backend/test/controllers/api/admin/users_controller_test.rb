require "test_helper"

class Api::Admin::UsersControllerTest < ActionDispatch::IntegrationTest
  def player(name, **options) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **options)

  def session_for(user)
    open_session.tap { |session| session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json }
  end

  def error(session) = session.response.parsed_body.dig("error", "message")

  let(:admin) { player("Crowler", role: "admin") }
  let(:jaden) { player("Jaden") }

  it "busca pelo apelido ou pelo e-mail, por parte, sem maiúsculas nem acento, com nível, DP, cadastro, último login, e-mail e banimento" do
    jaden
    %w[Jasmine Syrus].each { |name| player(name) }
    Economy::Ledger.post!(jaden, 120, reason: "duel", key: "partida:1")
    jaden.sessions.create!
    session = session_for(admin)
    session.get api_admin_users_path(q: "JÁ"), as: :json

    data = session.response.parsed_body["data"]
    assert_equal %w[Jaden Jasmine], data.pluck("nickname")
    assert_equal [ 120, 1, false, nil, "player" ], data.first.values_at("dp", "level", "email_verified", "banned", "role")
    assert_equal [ true, true ], data.first.values_at("created_at", "last_login_at").map(&:present?)
    session.get api_admin_users_path(q: "syrus@exa"), as: :json
    assert_equal %w[Syrus], session.response.parsed_body["data"].pluck("nickname")
  end

  it "a busca traz no máximo 50 jogadores" do
    User.insert_all!(Array.new(51) { |index| { email: "aluno#{index}@example.com", nickname: "Aluno#{index}", password_digest: "x", age_group: "18+" } })
    session = session_for(admin)
    session.get api_admin_users_path(q: "aluno"), as: :json

    assert_equal 50, session.response.parsed_body["data"].size
  end

  it "o detalhe diz se o jogador venceu cada partida, e nada quando ela empatou ou não terminou" do
    { "vitória" => 0, "derrota" => 1, "sem vencedor" => nil }.each_with_index do |(_result, winner_team), index|
      match = Match.create!(banlist: false, destiny_draw: true, seed: [ 1, 2, 3, 4 ], started_at: index.hours.ago, winner_team:)
      match.players.create!(team: 0, seat: 0, user: jaden, deck: {})
      match.players.create!(team: 1, seat: 1, character: "chumley", deck: {})
    end
    session = session_for(admin)
    session.get api_admin_user_path(jaden), as: :json

    assert_equal [ true, false, nil ], session.response.parsed_body.dig("data", "matches").pluck("won")
  end

  it "o detalhe traz decks, coleção, partidas, extrato de DP, vitórias contra personagem e as ações do admin" do
    jaden.decks.create!(name: "Heróis")
    Economy::Ledger.post!(jaden, 120, reason: "duel", key: "partida:1")
    jaden.character_wins.create!(character: "chumley", wins: 2)
    match = Match.create!(banlist: false, destiny_draw: true, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    match.players.create!(team: 0, seat: 0, user: jaden, deck: {})
    match.players.create!(team: 1, seat: 1, character: "chumley", deck: {})
    AdminAction.create!(admin:, user: jaden, kind: "unban", reason: "Teste")
    session = session_for(admin)
    session.get api_admin_user_path(jaden), as: :json

    data = session.response.parsed_body["data"]
    assert_equal [ "Jaden", [ "Heróis" ], [ 120 ], [ "Chumley" ], [ "unban" ], [ "Crowler" ] ],
                 [ data.dig("user", "nickname"), data["decks"].pluck("name"), data["dp"].pluck("amount"), data["characters"].pluck("name"),
                   data["actions"].pluck("kind"), data["actions"].pluck("admin") ]
    assert_equal [ { "cards" => 0, "copies" => 0 }, [ match.id ], [ "Chumley" ] ], [ data["collection"], data["matches"].pluck("id"), data["matches"].pluck("opponent") ]
  end

  it "banir pede a senha de novo depois de 15 minutos de login; com ela, bane e o banido perde a sessão" do
    victim = session_for(jaden)
    session = session_for(admin)
    until_day = 30.days.from_now.to_date

    travel 16.minutes do
      session.post ban_api_admin_user_path(jaden), params: { reason: "Spam", until: until_day.iso8601 }, as: :json
      assert_equal [ 428, "Confirme sua senha para continuar." ], [ session.response.status, error(session) ]
      session.post api_admin_confirmation_path, params: { password: "errada" }, as: :json
      assert_equal [ 422, "Senha incorreta." ], [ session.response.status, error(session) ]
      session.post api_admin_confirmation_path, params: { password: "duelista123" }, as: :json
      assert_equal 204, session.response.status
      session.post ban_api_admin_user_path(jaden), params: { reason: "Spam", until: until_day.iso8601 }, as: :json
    end

    assert_equal [ 200, "Spam" ], [ session.response.status, session.response.parsed_body.dig("data", "user", "banned", "reason") ]
    assert_equal [ true, until_day.end_of_day.to_i ], [ jaden.reload.banned?, jaden.banned_until.to_i ]
    victim.get api_session_path
    assert_nil victim.response.parsed_body["user"]
    victim.post api_realtime_token_path, as: :json
    assert_equal 401, victim.response.status
  end

  it "prazo que não é data, motivo em branco e banir a si mesmo voltam 422 com a mensagem" do
    session = session_for(admin)
    session.post ban_api_admin_user_path(jaden), params: { reason: "Spam", until: "amanhã" }, as: :json
    assert_equal [ 422, "Escolha uma data válida para o fim do banimento." ], [ session.response.status, error(session) ]
    session.post ban_api_admin_user_path(jaden), params: { reason: " " }, as: :json
    assert_equal [ 422, "Escreva o motivo." ], [ session.response.status, error(session) ]
    session.post ban_api_admin_user_path(admin), params: { reason: "Teste" }, as: :json
    assert_equal [ 422, "Você não pode banir a si mesmo." ], [ session.response.status, error(session) ]
  end

  it "desbane e ajusta o DP com motivo; o valor do DP precisa ser um inteiro" do
    jaden.update!(banned_at: 1.day.ago, ban_reason: "Spam")
    session = session_for(admin)
    session.post unban_api_admin_user_path(jaden), params: { reason: "Engano" }, as: :json
    assert_equal [ 200, nil ], [ session.response.status, session.response.parsed_body.dig("data", "user", "banned") ]

    session.post dp_api_admin_user_path(jaden), params: { amount: 250, reason: "Compensação" }, as: :json
    assert_equal [ 200, 250 ], [ session.response.status, session.response.parsed_body.dig("data", "user", "dp") ]
    session.post dp_api_admin_user_path(jaden), params: { amount: "dez", reason: "Compensação" }, as: :json
    assert_equal [ 422, "Diga quanto DP muda." ], [ session.response.status, error(session) ]
    session.post dp_api_admin_user_path(jaden), params: { amount: -300, reason: "Correção" }, as: :json
    assert_equal [ 422, "O saldo não pode ficar negativo." ], [ session.response.status, error(session) ]
  end

  it "jogador que não existe dá 404" do
    session = session_for(admin)
    session.get api_admin_user_path(0), as: :json

    assert_equal 404, session.response.status
  end
end
