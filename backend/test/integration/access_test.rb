require "test_helper"

class AccessTest < ActionDispatch::IntegrationTest
  include StarterDeckCards

  SIGN_IN = "Entre na sua conta para continuar.".freeze

  PUBLIC = [ "GET /api/cards/details", "GET /api/cards", "GET /api/cards/:id", "GET /api/packs", "GET /api/banlists", "GET /api/session",
             "POST /api/session", "DELETE /api/session", "POST /api/registrations", "PATCH /api/email_verification",
             "PUT /api/email_verification", "PATCH /api/password", "PUT /api/password", "POST /api/password", "POST /api/bug_reports",
             "POST /api/vitals" ].freeze

  OWNER_ONLY = {
    "GET /api/decks/:id" => 404, "PATCH /api/decks/:id" => 404, "PUT /api/decks/:id" => 404, "DELETE /api/decks/:id" => 404,
    "GET /api/decks/:id/export.:format" => 404, "GET /api/matches/:id" => 404, "POST /api/matches/:id/responses" => 404,
    "POST /api/matches/:id/surrender" => 404, "POST /api/matches/:id/emotes" => 404, "POST /api/matches/:id/settings" => 404,
    "GET /api/matches/:id/replay" => 404, "POST /api/rooms/:code/leave" => 404, "POST /api/rooms/:code/ready" => 404,
    "POST /api/rooms/:code/hand" => 404, "POST /api/rooms/:code/first" => 404, "POST /api/rooms/:code/kick" => 403
  }.freeze

  SHARED = [ "GET /api/cards/:id", "GET /api/rooms/:code", "POST /api/rooms/:code/join", "POST /api/characters/:id/duels",
             "GET /api/characters/:id/recipe", "POST /api/characters/:id/recipe", "GET /api/shop/converter/groups/:amount" ].freeze

  def self.routes
    Rails.application.routes.routes.filter_map do |route|
      path = route.path.spec.to_s.delete_suffix("(.:format)")
      "#{route.verb} #{path}" if path.start_with?("/api/") && route.verb.present?
    end.uniq
  end

  def player(name, **options) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **options)

  def session_for(user)
    open_session.tap { |session| session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json }
  end

  def call(session, route, ids = {}, params = {})
    verb, path = route.split(" ", 2)
    path = path.gsub(/:(\w+)/) { ids.fetch(Regexp.last_match(1).to_sym, 1) }
    verb == "GET" ? session.get(path, params:) : session.process(verb.downcase.to_sym, path, params:, as: :json)
    session.response
  end

  def signed_out?(response) = response.status == 401 && response.parsed_body.dig("error", "message") == SIGN_IN

  let(:jaden) { player("Jaden") }
  let(:syrus) { player("Syrus") }
  let(:chazz) { player("Chazz") }

  it "só as rotas públicas abrem sem login; o resto pede login" do
    open = self.class.routes.reject { |route| signed_out?(call(open_session, route)) }

    assert_equal PUBLIC.sort, open.sort
  end

  it "a conta banida, com a sessão de antes, não passa de nenhuma rota que pede login" do
    session = session_for(jaden)
    jaden.update_columns(banned_at: Time.current, ban_reason: "Spam")

    passed = (self.class.routes - PUBLIC).reject { |route| signed_out?(call(session, route)) }

    assert_empty passed
  end

  it "toda rota com id ou código é só do dono, de todo mundo de propósito ou do admin" do
    with_ids = self.class.routes.grep(/:\w+/).reject { |route| route.include?("/api/admin/") }

    assert_empty with_ids - OWNER_ONLY.keys - SHARED
  end

  it "quem não é dono não vê nem mexe no deck, na partida e na sala dos outros" do
    load_starter_deck_cards
    [ jaden, syrus, chazz ].each { |user| Decks::EraStarter.give_first(user) }
    room = Room.create!(owner: jaden, code: "ABC234")
    [ jaden, syrus ].each_with_index { |user, seat| room.players.create!(user:, seat:, deck: user.decks.sole, ready: true) }
    match = Matches::Start.new(room).call
    bastion = player("Bastion").tap { |user| Decks::EraStarter.give_first(user) }
    waiting = Room.create!(owner: bastion, code: "DEF567")
    waiting.players.create!(user: bastion, seat: 0, deck: bastion.decks.sole)
    deck = jaden.decks.sole
    answered = match.responses.count
    outsider = session_for(chazz)

    statuses = OWNER_ONLY.keys.index_with do |route|
      ids = { id: route.include?("/decks/") ? deck.id : match.id, code: waiting.code, format: "ydk" }
      call(outsider, route, ids, { name: "Roubado", user_id: syrus.id, seq: 0, response: { command: "end" }, ready: true,
                                   deck_id: chazz.decks.sole.id, hand: "rock", first: true, emote: "gg" }).status
    end

    assert_equal OWNER_ONLY, statuses
    assert_equal [ "Mago e Cavaleiro", "dueling", answered ], [ deck.reload.name, match.reload.status, match.responses.count ]
    assert_equal [ bastion.id ], waiting.players.pluck(:user_id)

    member = session_for(bastion)
    member.post ready_api_room_path(waiting.code), params: { ready: true, deck_id: jaden.decks.sole.id }, as: :json
    assert_equal 404, member.response.status
    member.post duels_api_character_path("chumley"), params: { deck_id: jaden.decks.sole.id }, as: :json
    assert_equal 404, member.response.status
  end

  it "nenhuma resposta para outro jogador traz o e-mail ou a senha de quem está na sala com ele" do
    load_starter_deck_cards
    [ jaden, chazz ].each { |user| Decks::EraStarter.give_first(user) }
    room = Room.create!(owner: jaden, code: "ABC234", public: true)
    room.players.create!(user: jaden, seat: 0, deck: jaden.decks.sole)
    session_for(jaden)
    session = session_for(chazz)
    session.post join_api_room_path(room.code), as: :json
    secrets = [ jaden.email, jaden.password_digest, "password_digest" ]

    bodies = self.class.routes.grep(/\AGET /).reject { |route| route.include?("/api/admin/") }.map do |route|
      call(session, route, { code: room.code, id: jaden.decks.sole.id, amount: 10 }).body
    end

    assert_empty secrets.select { |secret| bodies.any? { |body| body.include?(secret) } }
  end

  it "nenhum parâmetro do cadastro ou da conta muda o papel" do
    load_starter_deck_cards
    post api_registrations_path, params: { email: "chazz@example.com", password: "duelista123", nickname: "Chazz", birth_date: "2000-01-01",
                                           terms_accepted: true, role: "admin" }, as: :json
    assert_response :created
    patch avatar_api_me_path, params: { avatar: "red", role: "admin" }, as: :json

    assert_equal "player", User.find_by!(nickname: "Chazz").role
  end
end
