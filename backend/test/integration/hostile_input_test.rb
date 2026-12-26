require "test_helper"

class HostileInputTest < ActionDispatch::IntegrationTest
  include StarterDeckCards
  include CharacterCards

  KEYS = %w[id email password nickname birth_date terms_accepted token name kind content cards card_id card_ids section quantity
            destiny key value reason version state admin_note note context seq response team before until against amount pack_id
            count replace ready first public banlist destiny_draw decision_seconds duel_minutes q from to user_id admin_id deck_id
            avatar emote hand code turn type chain_mode self_chain choose_order card_type property attribute race monster_type
            level atk_min atk_max def_min def_max pack sort order].freeze

  VALUES = [ [ 1, 2 ], { "a" => { "b" => 1 } }, 10**30, -1, true, nil, "\u0000",
             "\u202E\u200B\u0007\u00A0\uFEFF\u{1F600}#{"x" * 3_000}" ].freeze

  ALONE = [ [ 1 ], { "a" => 1 }, 10**30, "\u202E#{"x" * 5_000}" ].freeze

  SHAPES = [
    { "cards" => [ { "card_id" => [ 1 ], "quantity" => { "a" => 1 }, "section" => 10**30, "destiny" => "x", "id" => nil } ] },
    { "cards" => [ 1, "x", nil, [ 1 ] ] },
    { "cards" => { "card_id" => 1 } },
    { "response" => { "command" => [ 1 ], "index" => { "a" => 1 }, "yes" => "x" * 1_000, "indexes" => [ { "a" => 1 } ], "position" => 10**30 } },
    { "response" => { "indexes" => 1, "places" => "x", "counts" => [ 10**30 ], "order" => [ [ 1 ] ] } },
    { "context" => { "route" => [ 1 ], "viewport" => { "a" => 1 }, "duel" => [ 1 ], "console" => [ { "a" => 1 } ] } },
    { "value" => { "short_turns" => [ 1 ], "daily_cap" => 10**30, "enabled" => "talvez", "message" => { "a" => 1 } } },
    { "card_ids" => [ [ 1 ], { "a" => 1 }, 10**30, "x" ] }
  ].freeze

  SEGMENTS = [ "abc", "-1", "99999999999999999999999", "1.5", "%E2%80%AE", "%5B%5D" ].freeze

  LEAK = %r{NoMethodError|TypeError|ArgumentError|ActiveRecord|PG::|undefined method|/app/|backtrace}i

  def self.routes
    Rails.application.routes.routes.filter_map do |route|
      path = route.path.spec.to_s.delete_suffix("(.:format)")
      [ route.verb, path, route.defaults[:controller] ] if path.start_with?("/api/") && route.verb.present?
    end.uniq
  end

  def player(name, **options) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **options)

  let(:jaden) { player("Jaden") }
  let(:syrus) { player("Syrus") }
  let(:card) { Card.find_by!(name: "Armed Ninja") }

  let(:match) do
    room = Room.create!(owner: syrus, code: "DEF567")
    [ syrus, jaden ].each_with_index { |user, seat| room.players.create!(user:, seat:, deck: user.decks.first, ready: true) }
    Matches::Start.new(room).call
  end

  before do
    load_starter_deck_cards
    [ jaden, syrus ].each { |user| Decks::StarterDeck.give_to(user) }
  end

  def waiting_room
    @waiting_room ||= Room.create!(owner: jaden, code: "ABC234").tap do |room|
      [ jaden, syrus ].each_with_index { |user, seat| room.players.create!(user:, seat:, deck: user.decks.first) }
    end
  end

  def id_for(path)
    case path
    when %r{\A/api/decks} then jaden.decks.first.id
    when %r{\A/api/(admin/)?matches} then match.id
    when %r{\A/api/admin/users} then syrus.id
    when %r{\A/api/admin/bug_reports} then BugReport.create!(reason: "screen", note: "Quebrou").id
    when %r{\A/api/characters} then "chumley"
    else card.id
    end
  end

  def concrete(path)
    path.sub(":code") { waiting_room.code }.sub(":key", "anti_farm").sub(":amount", "10").sub(":id") { id_for(path) }
  end

  def baseline(verb, path)
    case "#{verb} #{path}"
    when "POST /api/session" then { "email" => jaden.email, "password" => "duelista123" }
    when "POST /api/registrations"
      { "email" => "chazz@example.com", "password" => "duelista123", "nickname" => "Chazz", "birth_date" => "2000-01-01", "terms_accepted" => true }
    when "POST /api/password" then { "email" => jaden.email }
    when "PATCH /api/password", "PUT /api/password" then { "token" => jaden.password_reset_token, "password" => "duelista456" }
    when "PATCH /api/email_verification", "PUT /api/email_verification" then { "token" => jaden.generate_token_for(:email_verification) }
    when "POST /api/matches/:id/responses" then { "seq" => match.responses.count, "response" => { "command" => "end" } }
    when "POST /api/matches/:id/emotes" then { "emote" => "gg" }
    when "POST /api/matches/:id/settings" then { "chain_mode" => "auto" }
    when %r{\A(POST|PATCH|PUT) /api/decks(/:id|/validate|/build)?\z} then { "name" => "Deck", "cards" => [ { "card_id" => card.id, "quantity" => 1 } ] }
    when "POST /api/decks/import" then { "kind" => "text", "name" => "Deck", "content" => "3 Armed Ninja" }
    when "POST /api/rooms/:code/ready" then { "ready" => true, "deck_id" => jaden.decks.first.id }
    when %r{\APOST /api/characters/}
      load_character_cards("chumley")
      { "deck_id" => jaden.decks.first.id }
    when "POST /api/rooms/:code/kick" then { "user_id" => syrus.id }
    when "POST /api/collection/seen" then { "card_ids" => [ card.id ] }
    when "PATCH /api/me/avatar" then { "avatar" => "red" }
    when "POST /api/bug_reports" then { "reason" => "screen", "note" => "Quebrou" }
    when "POST /api/vitals" then { "route" => "/cartas", "device" => "mobile", "metrics" => { "LCP" => 900 } }
    when "POST /api/shop/conversions" then { "key" => "conversao-1", "cards" => [ { "id" => card.id, "quantity" => 10 } ] }
    when "POST /api/shop/purchases" then { "key" => "compra-1", "count" => 1 }
    when "POST /api/admin/users/:id/ban" then { "reason" => "Spam", "until" => 1.week.from_now.to_date.iso8601 }
    when "POST /api/admin/users/:id/dp" then { "reason" => "Bônus", "amount" => 10 }
    when %r{\A(PATCH|PUT|DELETE) /api/admin/settings} then { "reason" => "Teste", "version" => 0, "value" => GameSettings::DEFAULTS["anti_farm"] }
    when %r{\A(PATCH|PUT) /api/admin/bug_reports} then { "state" => "resolved", "admin_note" => "Feito" }
    when %r{\APOST /api/admin/} then { "reason" => "Teste" }
    else {}
    end
  end

  def signed_in(path)
    user = path.start_with?("/api/admin") ? player("Crowler", role: "admin") : jaden
    open_session.tap do |session|
      session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json
      session.post api_admin_confirmation_path, params: { password: "duelista123" }, as: :json if user.admin?
    end
  end

  def attempts(verb, path, controller, target)
    source = Rails.root.join("app/controllers/#{controller}_controller.rb").read
    own = KEYS.select { |key| source.match?(/\b#{key}\b/) }
    valid = baseline(verb, path)
    every = VALUES.map { |value| [ target, KEYS.index_with(value) ] }
    alone = (own | valid.keys).product(ALONE).map { |key, value| [ target, valid.merge(key => value) ] }
    shapes = SHAPES.select { |shape| own.intersect?(shape.keys) }.map { |shape| [ target, valid.merge(shape) ] }
    segments = path.include?(":") ? SEGMENTS.map { |segment| [ path.gsub(/:\w+/, segment), valid ] } : []
    every + alone + shapes + segments
  end

  def problem(session, verb, path, params, body: nil)
    label = "#{verb} #{path} #{params.to_s[0, 120]}"
    if verb == "GET"
      session.get(path, params:)
    elsif body
      session.process(verb.downcase.to_sym, path, params: body, headers: { "CONTENT_TYPE" => "application/json" })
    else
      session.process(verb.downcase.to_sym, path, params:, as: :json)
    end
    response = session.response
    return "#{label}: #{response.status}" if response.status == 500

    "#{label}: detalhe interno na resposta: #{response.body[0, 200]}" if response.status >= 400 && response.body.match?(LEAK)
  rescue StandardError => error
    "#{label}: #{error.class}: #{error.message[0, 160]}"
  end

  it "recusa sem erro o corpo fora do formato, que a API não usa" do
    bodies = { "multipart/form-data; boundary=" => "x", "multipart/form-data; boundary=a; boundary=b" => "x",
               "multipart/form-data; boundary=#{"a" * 300}" => "x", "application/x-www-form-urlencoded" => "a=%FF&%=1",
               "application/json" => "{\"a\":\xFF", "application/json; charset=utf-16" => "{}" }
    statuses = [ api_session_path, api_registrations_path, api_bug_reports_path ].product(bodies.to_a).to_h do |path, (type, body)|
      post path, params: body.b, headers: { "CONTENT_TYPE" => type }
      [ [ path, type.first(60) ], response.status ]
    end

    assert_empty statuses.reject { |_request, status| [ 400, 401, 422 ].include?(status) }
  end

  it "arquivo mandado em formulário nem é gravado: a API não recebe arquivo" do
    file = Rack::Test::UploadedFile.new(StringIO.new("x"), "text/plain", original_filename: "a.txt")
    Tempfile.expects(:new).never

    post api_session_path, params: { email: file, password: "x" }
    assert_response :unauthorized
  end

  it "cabeçalho de rede diferente do esperado e cookie com bytes inválidos não derrubam o pedido" do
    get api_session_path, headers: { "Client-Ip" => "200.1.1.1", "X-Forwarded-For" => "200.2.2.2" }
    assert_response :success

    post validate_api_decks_path, headers: { "Cookie" => "session_id=%FF" }, as: :json
    assert_response :unauthorized
  end

  routes.each do |verb, path, controller|
    it "#{verb} #{path} responde sem erro e sem detalhe interno a entrada hostil" do
      session = signed_in(path)
      target = concrete(path)
      problems = Rails.logger.silence do
        tries = attempts(verb, path, controller, target).map { |url, params| problem(session, verb, url, params) }
        tries << problem(session, verb, target, {}, body: "{\"name\": ") unless verb == "GET"
        tries
      end

      assert_empty problems.compact.uniq
    end
  end
end
