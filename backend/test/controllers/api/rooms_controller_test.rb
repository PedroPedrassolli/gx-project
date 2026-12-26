require "test_helper"

class Api::RoomsControllerTest < ActionDispatch::IntegrationTest
  include StarterDeckCards

  def player(name) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+")

  def session_for(user)
    open_session.tap { |session| session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json }
  end

  def room_for(owner, **options) = Room.create!(owner:, code: Room.new_code, **options).tap { |room| room.players.create!(user: owner, seat: 0) }

  def events(user) = Realtime::Publisher.current.events_for(user.id)

  let(:jaden) { player("Jaden") }
  let(:syrus) { player("Syrus") }

  before { Realtime::Publisher.current.clear }

  it "pede login" do
    get api_rooms_path

    assert_response :unauthorized
  end

  it "cria a sala com as opções e senta o dono no primeiro lugar" do
    owner = session_for(jaden)
    owner.post api_rooms_path, params: { public: false, banlist: false, destiny_draw: false }, as: :json

    assert_equal 201, owner.response.status
    data = owner.response.parsed_body["data"]
    assert_match(/\A[A-HJ-NP-Z2-9]{6}\z/, data["code"])
    assert_equal [ false, false, false, "waiting", 2, jaden.id ], data.values_at("public", "banlist", "destiny_draw", "status", "seats", "owner_id")
    assert_equal [ { "seat" => 0, "user_id" => jaden.id, "nickname" => "Jaden", "ready" => false, "deck_chosen" => false } ], data["players"]
    assert_equal [ 90, 60 ], data.values_at("decision_seconds", "duel_minutes")
  end

  it "o dono escolhe o tempo de resposta e o do duelo; sem limite vem nulo" do
    owner = session_for(jaden)
    owner.post api_rooms_path, params: { decision_seconds: 30, duel_minutes: nil }, as: :json

    assert_equal 201, owner.response.status
    assert_equal [ 30, nil ], owner.response.parsed_body["data"].values_at("decision_seconds", "duel_minutes")
    assert_equal [ 30, nil ], [ Room.sole.decision_seconds, Room.sole.duel_minutes ]
  end

  it "tempo fora das opções não cria a sala, e quem estava em outra continua nela" do
    room = room_for(jaden)
    owner = session_for(jaden)
    owner.post api_rooms_path, params: { decision_seconds: 45, duel_minutes: 0 }, as: :json

    error = owner.response.parsed_body["error"]
    assert_equal [ 422, "Confira as opções da sala.", %w[decision_seconds duel_minutes] ],
                 [ owner.response.status, error["message"], error["fields"].keys.sort ]
    assert_equal [ room.id ], Room.pluck(:id)
    assert_equal [ jaden.id ], room.players.reload.map(&:user_id)
  end

  it "o dono escolhe até que época os decks vão, e quem vê a lista ou abre a sala vê o limite" do
    owner = session_for(jaden)
    owner.post api_rooms_path, params: { max_era: "5ds" }, as: :json
    assert_equal [ 201, "5ds" ], [ owner.response.status, owner.response.parsed_body.dig("data", "max_era") ]

    guest = session_for(syrus)
    guest.get api_rooms_path
    assert_equal "5ds", guest.response.parsed_body["data"].sole["max_era"]
    guest.get api_room_path(Room.sole.code)
    assert_equal "5ds", guest.response.parsed_body.dig("data", "max_era")
  end

  it "sem escolher a época a sala não tem limite, e época que não existe não cria a sala" do
    owner = session_for(jaden)
    owner.post api_rooms_path, as: :json
    assert_equal [ 201, nil ], [ owner.response.status, Room.sole.max_era ]

    [ "vrains", "", 3 ].each do |max_era|
      owner.post api_rooms_path, params: { max_era:, replace: true }, as: :json
      assert_equal [ 422, %w[max_era] ], [ owner.response.status, owner.response.parsed_body.dig("error", "fields").keys ]
    end
    assert_nil Room.sole.max_era
  end

  it "sala só com cartas do DM existe quando a era está aberta para todos" do
    owner = session_for(jaden)
    created = lambda do |access|
      %w[new_eras dm_era].zip([ "everyone", access ]) { |key, value| GameSetting.find_or_initialize_by(key:).update!(value: { access: value }) }
      owner.post api_rooms_path, params: { max_era: "dm", replace: true }, as: :json
      owner.response.status
    end

    jaden.update!(role: "admin")
    assert_equal [ 422, 422, 201 ], %w[off admins everyone].map(&created)
    assert_equal "dm", Room.sole.max_era
  end

  it "lista as salas públicas esperando gente, sem as privadas e as paradas há mais de 1 hora" do
    first = room_for(jaden)
    second = room_for(syrus)
    room_for(player("Chazz"), public: false)
    room_for(player("Alexis")).update_columns(updated_at: 2.hours.ago)

    session = session_for(player("Bastion"))
    session.get api_rooms_path

    assert_equal [ [ second.code, first.code ], nil ], [ session.response.parsed_body["data"].pluck("code"), session.response.parsed_body["mine"] ]
    assert_equal({ "code" => first.code, "owner" => "Jaden", "owner_avatar" => nil, "players" => 1, "seats" => 2, "banlist" => true,
                   "destiny_draw" => true,
                   "decision_seconds" => 90, "duel_minutes" => 60, "max_era" => nil },
                 session.response.parsed_body["data"].last)
  end

  it "entra no primeiro lugar livre, avisa os dois e esconde o deck do outro" do
    room = room_for(jaden)
    room.players.first.update!(deck: jaden.decks.create!(name: "Heróis"))
    session_for(syrus).tap { |guest| guest.post join_api_room_path(room.code.downcase), as: :json }

    assert_equal [ 0, 1 ], room.players.reload.map(&:seat)
    owner_view = events(jaden).sole.data[:players].first
    guest_view = events(syrus).sole.data[:players].first
    assert_equal [ "room.updated", true, jaden.decks.sole.id ], [ events(jaden).sole.name, owner_view[:deck_chosen], owner_view[:deck_id] ]
    assert_equal [ true, nil ], [ guest_view[:deck_chosen], guest_view[:deck_id] ]
  end

  it "quem já está na sala continua no mesmo lugar, e a sala cheia não aceita mais ninguém" do
    room = room_for(jaden)
    guest = session_for(syrus)
    2.times { guest.post join_api_room_path(room.code), as: :json }
    assert_equal [ jaden.id, syrus.id ], room.players.reload.map(&:user_id)

    late = session_for(player("Chazz"))
    late.post join_api_room_path(room.code), as: :json

    assert_equal [ 422, "A sala está cheia." ], [ late.response.status, late.response.parsed_body.dig("error", "message") ]
  end

  it "numa sala, criar ou entrar em outra pergunta antes (409 com o código); com replace, sai da anterior" do
    first = room_for(jaden)
    chazz = player("Chazz")
    second = room_for(chazz)
    guest = session_for(syrus)
    guest.post join_api_room_path(first.code), as: :json

    guest.post api_rooms_path, as: :json
    assert_equal [ 409, "Você já está na sala #{first.code}." ], [ guest.response.status, guest.response.parsed_body.dig("error", "message") ]
    guest.post join_api_room_path(second.code), as: :json
    assert_equal [ 409, [ jaden.id, syrus.id ], 2 ], [ guest.response.status, first.players.reload.map(&:user_id), Room.count ]

    guest.post join_api_room_path(second.code), params: { replace: true }, as: :json
    assert_equal [ [ jaden.id ], [ chazz.id, syrus.id ] ], [ first.players.reload.map(&:user_id), second.players.reload.map(&:user_id) ]
    guest.post api_rooms_path, params: { replace: true }, as: :json
    assert_equal [ 201, [ chazz.id ] ], [ guest.response.status, second.players.reload.map(&:user_id) ]
    assert_equal syrus.id, Room.find_by!(code: guest.response.parsed_body.dig("data", "code")).owner_id
  end

  it "o dono que cria outra sala com replace apaga a anterior e avisa quem estava nela" do
    room = room_for(jaden)
    room.players.create!(user: syrus, seat: 1)
    owner = session_for(jaden)
    owner.post api_rooms_path, params: { replace: true }, as: :json

    assert_equal [ 201, false, 1 ], [ owner.response.status, Room.exists?(room.id), Room.count ]
    assert_equal [ "room.closed", { code: room.code } ], [ events(syrus).last.name, events(syrus).last.data ]
    assert_nil syrus.reload.room_player
  end

  it "a lista traz a sala do jogador à parte, mesmo privada, com quem está nela e quando ela fecha" do
    mine = room_for(jaden, public: false)
    mine.players.create!(user: syrus, seat: 1)
    other = room_for(player("Chazz"))
    session = session_for(syrus)
    session.get api_rooms_path

    body = session.response.parsed_body
    assert_equal [ [ other.code ], mine.code, false, "waiting", %w[Jaden Syrus] ],
                 [ body["data"].pluck("code"), *body["mine"].values_at("code", "public", "status"), body["mine"]["players"].pluck("nickname") ]
    assert_equal (mine.reload.updated_at + 24.hours).as_json, body["mine"]["expires_at"]
  end

  it "sala parada há 24 horas some: dá 404, sai da lista e da sessão e não prende ninguém" do
    room = room_for(jaden)
    room.update_columns(updated_at: 25.hours.ago)
    owner = session_for(jaden)

    owner.get api_room_path(room.code)
    assert_equal 404, owner.response.status
    owner.post join_api_room_path(room.code), as: :json
    assert_equal 404, owner.response.status
    owner.get api_rooms_path
    assert_nil owner.response.parsed_body["mine"]
    owner.get api_session_path
    assert_nil owner.response.parsed_body["room"]
    owner.post api_rooms_path, as: :json
    assert_equal [ 201, false ], [ owner.response.status, Room.exists?(room.id) ]
  end

  it "sai da sala; se o dono sai, a sala fecha e avisa quem ficou" do
    room = room_for(jaden)
    room.players.create!(user: syrus, seat: 1)
    session_for(syrus).post leave_api_room_path(room.code), as: :json

    assert_equal [ jaden.id ], room.players.reload.map(&:user_id)
    room.players.create!(user: syrus, seat: 1)
    session_for(jaden).post leave_api_room_path(room.code), as: :json

    assert_not Room.exists?(room.id)
    assert_equal [ "room.closed", { code: room.code } ], [ events(syrus).last.name, events(syrus).last.data ]
  end

  describe "pronto" do
    before { load_starter_deck_cards }

    it "fica pronto com um deck válido, e o outro só vê que escolheu" do
      room = room_for(jaden)
      room.players.create!(user: syrus, seat: 1)
      Decks::StarterDeck.give_to(jaden)
      deck = jaden.decks.sole
      session = session_for(jaden)
      session.post ready_api_room_path(room.code), params: { deck_id: deck.id, ready: true }, as: :json

      assert_equal [ 200, true, deck.id ], [ session.response.status, *session.response.parsed_body.dig("data", "players", 0).values_at("ready", "deck_id") ]
      assert_equal [ true, true, nil ], events(syrus).last.data[:players].first.values_at(:ready, :deck_chosen, :deck_id)
    end

    def ready_room
      room = room_for(jaden)
      Decks::StarterDeck.give_to(jaden)
      Decks::StarterDeck.give_to(syrus)
      room.players.first.update!(deck: jaden.decks.sole, ready: true)
      room.players.create!(user: syrus, seat: 1, deck: syrus.decks.sole, ready: true)
      room
    end

    it "com os dois prontos, o pedra, papel e tesoura decide quem começa e o duelo começa" do
      room = room_for(jaden)
      room.players.create!(user: syrus, seat: 1, deck: Decks::StarterDeck.give_to(syrus) && syrus.decks.sole, ready: true)
      Decks::StarterDeck.give_to(jaden)
      owner = session_for(jaden)
      guest = session_for(syrus)
      owner.post ready_api_room_path(room.code), params: { deck_id: jaden.decks.sole.id, ready: true }, as: :json
      assert_equal({ "hand" => nil, "chosen" => [], "last" => nil, "chooser_seat" => nil }, owner.response.parsed_body.dig("data", "opening"))
      assert_equal 0, Match.count

      owner.post hand_api_room_path(room.code), params: { hand: "rock" }, as: :json
      assert_equal [ "rock", [ 0 ] ], owner.response.parsed_body.dig("data", "opening").values_at("hand", "chosen")
      assert_equal [ nil, [ 0 ] ], events(syrus).last.data[:opening].values_at(:hand, :chosen)

      guest.post hand_api_room_path(room.code), params: { hand: "scissors" }, as: :json
      assert_equal({ "hand" => nil, "chosen" => [], "last" => { "0" => "rock", "1" => "scissors" }, "chooser_seat" => 0 },
                   guest.response.parsed_body.dig("data", "opening"))

      guest.post first_api_room_path(room.code), params: { first: true }, as: :json
      assert_equal [ 422, "Quem escolhe quem começa é quem ganhou." ], [ guest.response.status, guest.response.parsed_body.dig("error", "message") ]

      owner.post first_api_room_path(room.code), params: { first: false }, as: :json
      match = Match.sole
      assert_equal [ "dueling", match.id ], owner.response.parsed_body["data"].values_at("status", "match_id")
      assert_equal syrus.id, match.players.find_by!(team: 0).user_id
      [ jaden, syrus ].each do |user|
        assert_includes events(user).map { |event| [ event.name, event.data ] }, [ "match.started", { code: room.code, match_id: match.id } ]
      end
      assert_equal [ jaden, syrus ].map { |user| Realtime::Publisher.channel_for(user.id) }.sort, Realtime::Publisher.current.channels.sort
    end

    it "deixar de estar pronto ou sair da sala recomeça a escolha" do
      room = ready_room
      Rooms::Opening.new(room).hand!(0, "rock")
      session_for(syrus).post ready_api_room_path(room.code), params: { ready: false }, as: :json
      assert_equal({}, room.reload.hands)

      room.players.last.update!(ready: true)
      Rooms::Opening.new(room).hand!(1, "paper")
      session_for(syrus).post leave_api_room_path(room.code), as: :json
      assert_equal [ {}, [ jaden.id ] ], [ room.reload.hands, room.players.map(&:user_id) ]
    end

    it "deck que mudou depois do pronto: o duelo não começa e quem escolheu fica sabendo" do
      room = ready_room
      Rooms::Opening.new(room).tap { |opening| opening.hand!(0, "rock") }.hand!(1, "scissors")
      syrus.decks.sole.deck_cards.where(section: "main").destroy_all
      owner = session_for(jaden)
      owner.post first_api_room_path(room.code), params: { first: true }, as: :json

      assert_equal [ 422, "Um deck mudou e não vale mais nesta sala: escolham de novo." ],
                   [ owner.response.status, owner.response.parsed_body.dig("error", "message") ]
      assert_equal [ 0, false, nil ], [ Match.count, room.players.reload.last.ready, room.reload.chooser_seat ]
    end

    it "deck apagado depois do pronto: quem o apagou deixa de estar pronto, em vez de repetir a escolha para sempre" do
      room = ready_room
      Rooms::Opening.new(room).tap { |opening| opening.hand!(0, "rock") }.hand!(1, "scissors")
      session_for(syrus).delete api_deck_path(syrus.decks.sole)
      owner = session_for(jaden)
      owner.post first_api_room_path(room.code), params: { first: true }, as: :json

      assert_equal [ 422, "Um deck mudou e não vale mais nesta sala: escolham de novo." ],
                   [ owner.response.status, owner.response.parsed_body.dig("error", "message") ]
      assert_equal [ true, false ], room.players.reload.map(&:ready)
      assert_equal [ false, false ], events(jaden).last.data[:players].last.values_at(:ready, :deck_chosen)
    end

    it "na sala com limite de época, nem o dono nem o convidado ficam prontos com um deck mais novo" do
      room = ready_room
      room.update!(max_era: "5ds")
      room.players.reload.each { |player| player.update!(ready: false) }
      card = jaden.decks.sole.deck_cards.first.card
      card.update!(era: "zexal")
      sessions = [ jaden, syrus ].map { |user| session_for(user) }

      sessions.each do |session|
        session.post ready_api_room_path(room.code), params: { ready: true }, as: :json
        error = session.response.parsed_body["error"]
        assert_equal [ 422, "Este deck não vale nesta sala.", [ "O deck tem carta do ZEXAL, e a sala só aceita até o 5D's." ] ],
                     [ session.response.status, error["message"], error.dig("fields", "deck") ]
      end
      assert_equal [ false, false ], room.players.reload.map(&:ready)

      card.update!(era: "5ds")
      sessions.each { |session| session.post ready_api_room_path(room.code), params: { ready: true }, as: :json }
      assert_equal [ true, true ], room.players.reload.map(&:ready)
    end

    it "na sala só do DM, uma carta do GX no deck não passa" do
      room = ready_room
      room.update!(max_era: "dm")
      deck = jaden.decks.sole
      Card.where(id: deck.deck_cards.select(:card_id)).update_all(era: "dm")
      assert_empty room.deck_errors(deck.reload)

      deck.deck_cards.first.card.update!(era: "gx")
      assert_equal [ "O deck tem carta do GX, e a sala só aceita o DM." ], room.deck_errors(deck.reload)
    end

    it "carta das novas eras ainda em teste não entra na sala nem com o dono admin, e tira do duelo quem já estava pronto" do
      room = ready_room
      jaden.update!(role: "admin")
      jaden.decks.sole.deck_cards.where(section: "main").first.card.update!(upcoming: true)
      GameSettings.update!("new_eras", { "access" => "admins" }, admin: jaden, reason: "Teste", version: 0)

      assert Decks::Validator.for(jaden.decks.sole, banlist: false).valid?
      assert_nil Matches::Start.new(room).call
      assert_equal [ false, false ], room.players.reload.map(&:ready)
      session = session_for(jaden)
      session.post ready_api_room_path(room.code), params: { ready: true }, as: :json
      assert_equal [ 422, "Este deck não vale nesta sala." ], [ session.response.status, session.response.parsed_body.dig("error", "message") ]
    end

    it "a revanche fica pronta com o deck de antes; sem deck nenhum, pede um" do
      room = room_for(jaden)
      session = session_for(jaden)
      session.post ready_api_room_path(room.code), params: { ready: true }, as: :json
      assert_equal [ 422, "Escolha um deck." ], [ session.response.status, session.response.parsed_body.dig("error", "message") ]

      Decks::StarterDeck.give_to(jaden)
      room.players.first.update!(deck: jaden.decks.sole)
      session.post ready_api_room_path(room.code), params: { ready: true }, as: :json
      assert_equal [ 200, true ], [ session.response.status, room.players.first.reload.ready ]
    end

    it "recusa deck incompleto e deck de outro jogador, e deixa de ficar pronto" do
      room = room_for(jaden)
      session = session_for(jaden)
      session.post ready_api_room_path(room.code), params: { deck_id: jaden.decks.create!(name: "Vazio").id, ready: true }, as: :json
      assert_equal [ 422, "Este deck não vale nesta sala." ], [ session.response.status, session.response.parsed_body.dig("error", "message") ]
      assert_not_empty session.response.parsed_body.dig("error", "fields", "deck")

      session.post ready_api_room_path(room.code), params: { deck_id: syrus.decks.create!(name: "Roid").id, ready: true }, as: :json
      assert_equal 404, session.response.status

      room.players.first.update!(ready: true)
      session.post ready_api_room_path(room.code), params: { ready: false }, as: :json
      assert_equal false, room.players.first.reload.ready
    end
  end

  it "o dono tira alguém da sala; os outros não podem" do
    room = room_for(jaden)
    room.players.create!(user: syrus, seat: 1)
    guest = session_for(syrus)
    guest.post kick_api_room_path(room.code), params: { user_id: jaden.id }, as: :json
    assert_equal 403, guest.response.status

    session_for(jaden).post kick_api_room_path(room.code), params: { user_id: syrus.id }, as: :json
    assert_equal [ jaden.id ], room.players.reload.map(&:user_id)
    assert_equal [ "room.kicked", { code: room.code } ], [ events(syrus).last.name, events(syrus).last.data ]
  end

  it "sala em duelo não aceita entrada, e quem duela não troca de sala" do
    room = room_for(jaden, status: "dueling")
    guest = session_for(syrus)
    guest.post join_api_room_path(room.code), as: :json
    assert_equal "Esta sala já está em duelo.", guest.response.parsed_body.dig("error", "message")

    owner = session_for(jaden)
    owner.post api_rooms_path, as: :json
    assert_equal [ 422, "Você está num duelo." ], [ owner.response.status, owner.response.parsed_body.dig("error", "message") ]
    owner.post leave_api_room_path(room.code), as: :json
    assert_equal [ 422, "Desista do duelo antes de sair da sala." ], [ owner.response.status, owner.response.parsed_body.dig("error", "message") ]
    assert room.reload.players.exists?(user: jaden)

    match = Match.create!(banlist: false, destiny_draw: true, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    match.players.create!(team: 0, seat: 0, user: syrus, deck: {})
    guest.post api_rooms_path, as: :json
    assert_equal [ 422, "Você está num duelo." ], [ guest.response.status, guest.response.parsed_body.dig("error", "message") ]
  end

  it "duelo com o prazo vencido não prende ninguém: acaba por tempo e o jogador cria outra sala" do
    load_starter_deck_cards
    room = room_for(jaden)
    room.players.create!(user: syrus, seat: 1)
    [ jaden, syrus ].each { |user| Decks::StarterDeck.give_to(user) }
    room.players.each { |player| player.update!(deck: player.user.decks.sole, ready: true) }
    match = Matches::Start.new(room).call
    owner = session_for(jaden)

    owner.post api_rooms_path, as: :json
    assert_equal 422, owner.response.status

    travel_to(match.reload.deadline_at + 1.second) do
      owner.post api_rooms_path, params: { replace: true }, as: :json
      assert_equal 201, owner.response.status
    end
    assert_equal [ "finished", "timeout", 1 - match.prompt_team ], match.reload.values_at(:status, :finish_reason, :winner_team)
  end

  it "a sala, a lista e o aviso em tempo real mostram o avatar que cada jogador escolheu" do
    jaden.update!(avatar: "yellow")
    syrus.update!(avatar: "blue")
    room = room_for(jaden)
    session = session_for(syrus)
    session.get api_rooms_path
    assert_equal({ "key" => "yellow" }, session.response.parsed_body["data"].sole["owner_avatar"])

    session.post join_api_room_path(room.code), as: :json
    session.get api_room_path(room.code)

    assert_equal [ { "key" => "yellow" }, { "key" => "blue" } ], session.response.parsed_body.dig("data", "players").pluck("avatar")
    assert_equal [ { "key" => "yellow" }, { "key" => "blue" } ], events(jaden).last.data[:players].pluck(:avatar)
  end

  it "mostra a sala pelo código, em maiúsculas ou minúsculas" do
    room = room_for(jaden)
    session = session_for(syrus)
    session.get api_room_path(room.code.downcase)

    assert_equal [ room.code, [ "Jaden" ] ], [ session.response.parsed_body.dig("data", "code"),
                                              session.response.parsed_body.dig("data", "players").pluck("nickname") ]
  end

  it "dois pegando o último lugar ao mesmo tempo: o segundo ouve que a sala encheu" do
    room = room_for(jaden)
    Room.any_instance.stubs(:free_seat).returns(0)
    guest = session_for(syrus)
    guest.post join_api_room_path(room.code), as: :json

    assert_equal [ 422, "A sala está cheia.", 1 ], [ guest.response.status, guest.response.parsed_body.dig("error", "message"), room.players.count ]
  end

  it "código desconhecido e sala de que não faz parte dão 404" do
    session = session_for(jaden)
    session.get api_room_path("ZZZZZZ")
    assert_equal 404, session.response.status

    session.post leave_api_room_path(room_for(syrus).code), as: :json
    assert_equal 404, session.response.status
  end

  it "sem o Ably no ar, a sala muda do mesmo jeito" do
    room = room_for(jaden)
    Realtime::MemoryPublisher.any_instance.stubs(:publish).raises(Realtime::AblyPublisher::Error, "sem conexão")
    guest = session_for(syrus)
    guest.post join_api_room_path(room.code), as: :json

    assert_equal [ 200, 2 ], [ guest.response.status, room.players.count ]
  end
end
