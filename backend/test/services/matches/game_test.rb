require "test_helper"

class Matches::GameTest < ActiveSupport::TestCase
  include StarterDeckCards

  def player(name) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+")

  let(:room) { Room.create!(owner: player("Jaden"), code: "ABC234") }
  let(:match) do
    load_starter_deck_cards
    [ room.owner, player("Syrus") ].each_with_index do |user, seat|
      Decks::StarterDeck.give_to(user)
      room.players.create!(user:, seat:, deck: user.decks.sole, ready: true)
    end
    Matches::Start.new(room).call
  end

  it "ao começar, guarda o turno, a fase e a primeira pergunta de verdade" do
    assert_equal [ 1, 0, 0x04, "select_idlecmd", 0 ], [ match.turn, match.turn_team, match.phase, match.prompt["type"], match.prompt_team ]
  end

  it "passa sozinho pelas cadeias sem opção e grava essas respostas" do
    assert_operator match.responses.count, :>, 0
    assert(match.responses.all? { |response| response.bytes == Matches::ChainRules::PASS })
  end

  PANTHER_WARRIOR = 42_035_044
  CHAMBERLAIN = 44_430_454

  it "com 'sempre perguntar', a corrente sem opção vira pergunta para aquele jogador" do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    2.times { |team| match.players.create!(team:, seat: team, chain_mode: team == 0 ? "always" : "auto", deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    Matches::Game.new(match).start!

    assert_equal [ "select_chain", 0, [] ], [ match.prompt["type"], match.prompt_team, match.prompt["chains"] ]
    assert(match.responses.all? { |response| response.team == 1 })
  end

  def chain_prompt(player, spe_count:, chains: [ { code: 73_915_051 } ], forced: false)
    { type: :select_chain, player:, spe_count:, forced:, hint_timing: 0, hint_timing_other: 0, chains: }
  end

  it "na corrente, passa sozinho quando nenhuma carta tem motivo para responder, como o modo Automático" do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    match.players.create!(team: 0, seat: 0, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] })
    match.players.create!(team: 1, seat: 1, chain_mode: "always", deck: { main: [ CHAMBERLAIN ] * 40, extra: [] })
    game = Matches::Game.new(match)

    assert_equal Matches::ChainRules::PASS, game.send(:automatic, chain_prompt(0, spe_count: 0))
    assert_nil game.send(:automatic, chain_prompt(0, spe_count: 1))
    assert_nil game.send(:automatic, chain_prompt(0, spe_count: 1, forced: true, chains: [ { code: 1 }, { code: 2 } ]))
    assert_nil game.send(:automatic, chain_prompt(1, spe_count: 0))
    assert_nil game.send(:automatic, chain_prompt(1, spe_count: 0, chains: []))
    match.players.find { |player| player.team == 1 }.update!(chain_mode: "never")
    assert_equal Matches::ChainRules::PASS, game.send(:automatic, chain_prompt(1, spe_count: 1))
    assert_nil game.send(:automatic, chain_prompt(1, spe_count: 1, forced: true, chains: [ { code: 1 }, { code: 2 } ]))
  end

  SATELLITE_CANNON = 50_400_231
  MIND_CONTROL = 37_520_316
  BLUE_EYES = 89_631_139
  DARK_MAGICIAN = 46_986_414
  SHINING_ANGEL = 95_956_346
  MZONE = Duel::Query::MONSTERS
  HAND = Duel::Query::HAND
  UP = DuelPuzzle::FACE_UP_ATTACK

  def chain_game(choose_order: false)
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    2.times { |team| match.players.create!(team:, seat: team, choose_order:, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    Matches::Game.new(match)
  end

  def take_control(puzzle, target)
    idle = puzzle.next_prompt
    puzzle.choose(idle, command: "activate", index: idle[:activatable].index { |card| card[:code] == MIND_CONTROL })
    targets = puzzle.next_prompt
    puzzle.choose(targets, indexes: [ targets[:cards].index { |card| card[:code] == target } ])
  end

  def end_phase(puzzle)
    puzzle.choose(puzzle.next_prompt, command: "end")
    puzzle.next_prompt
  end

  def shape(prompt) = [ prompt[:type], prompt[:forced], prompt[:spe_count], prompt[:chains].pluck(:code).sort ]

  it "na End Phase, o efeito obrigatório sozinho, como o do Satellite Cannon, resolve sem perguntar (report 6)" do
    puzzle = DuelPuzzle.new([ [ 0, SATELLITE_CANNON, MZONE, 0, UP ] ]).start
    prompt = end_phase(puzzle)

    assert_equal [ :select_chain, true, 0, [ SATELLITE_CANNON ] ], shape(prompt)
    assert_equal Matches::ChainRules::FIRST, chain_game.send(:automatic, prompt)
    assert_equal Matches::ChainRules::FIRST, chain_game(choose_order: true).send(:automatic, prompt)
  end

  it "dois gatilhos obrigatórios ao mesmo tempo ficam na ordem da engine, a menos que o jogador escolha" do
    prompt = chain_prompt(1, spe_count: Matches::ChainRules::OPTIONAL_TRIGGERS, forced: true, chains: [ { code: 1 }, { code: 1 } ])

    assert_equal Matches::ChainRules::FIRST, chain_game.send(:automatic, prompt)
    assert_nil chain_game(choose_order: true).send(:automatic, prompt)
  end

  it "na End Phase, a volta do controle de dois Mind Control fica na ordem da engine, a menos que o jogador escolha (report 5)" do
    puzzle = DuelPuzzle.new([ [ 0, MIND_CONTROL, HAND, 0, UP ], [ 0, MIND_CONTROL, HAND, 1, UP ],
                              [ 1, BLUE_EYES, MZONE, 0, UP ], [ 1, DARK_MAGICIAN, MZONE, 1, UP ] ]).start
    [ BLUE_EYES, DARK_MAGICIAN ].each { |monster| take_control(puzzle, monster) }
    prompt = end_phase(puzzle)

    assert_equal [ :select_chain, true, 0, [ DARK_MAGICIAN, BLUE_EYES ] ], shape(prompt)
    assert_nil chain_game(choose_order: true).send(:automatic, prompt)
    game = chain_game
    while prompt[:type] == :select_chain && prompt[:forced]
      puzzle.respond(game.send(:automatic, prompt))
      prompt = puzzle.next_prompt
    end
    assert_equal [ DARK_MAGICIAN, BLUE_EYES ], puzzle.query_location(1, MZONE).filter_map { |card| card&.dig(:code) }.sort
  end

  it "no Automático, não pergunta para encadear no próprio efeito, a menos que o jogador peça" do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current,
                          chain: [ { code: 1, controller: 1, location: 0x8, sequence: 0 }, { code: 2, controller: 0, location: 0x8, sequence: 1 } ])
    2.times { |team| match.players.create!(team:, seat: team, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    game = Matches::Game.new(match)

    assert_equal Matches::ChainRules::PASS, game.send(:automatic, chain_prompt(0, spe_count: 1))
    assert_nil game.send(:automatic, chain_prompt(1, spe_count: 1))
    match.players.find { |player| player.team == 0 }.update!(self_chain: true)
    assert_nil game.send(:automatic, chain_prompt(0, spe_count: 1))
    match.players.find { |player| player.team == 0 }.update!(self_chain: false, chain_mode: "always")
    assert_nil game.send(:automatic, chain_prompt(0, spe_count: 1))
  end

  it "no Automático, pergunta pelo segundo efeito opcional que ativa junto, como o do outro Shining Angel (report 9)" do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current,
                          chain: [ { code: SHINING_ANGEL, controller: 0, location: 0x10, sequence: 0 } ])
    2.times { |team| match.players.create!(team:, seat: team, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    second = chain_prompt(0, spe_count: Matches::ChainRules::OPTIONAL_TRIGGERS, chains: [ { code: SHINING_ANGEL } ])

    assert_nil Matches::Game.new(match).send(:automatic, second)
  end

  it "a ordem dos efeitos que ativam juntos fica com a engine, a menos que o jogador queira escolher" do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    2.times { |team| match.players.create!(team:, seat: team, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    game = Matches::Game.new(match)
    order = { type: :sort_chain, player: 0, cards: [ { code: 1 }, { code: 2 } ] }

    assert_equal Duel::ResponseEncoder.encode(:sort_chain, {}), game.send(:automatic, order)
    match.players.find { |player| player.team == 0 }.update!(choose_order: true)
    assert_nil game.send(:automatic, order)
  end

  it "o computador decide a própria corrente: o passe automático dele é só sem nada para encadear" do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    match.players.create!(team: 0, seat: 0, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] })
    match.players.create!(team: 1, seat: 1, character: "chumley", deck: { main: [ CHAMBERLAIN ] * 40, extra: [] })
    game = Matches::Game.new(match)

    assert_nil game.send(:automatic, chain_prompt(1, spe_count: 0))
    assert_equal Matches::ChainRules::PASS, game.send(:automatic, chain_prompt(1, spe_count: 0, chains: []))
  end

  def chamberlain_match(**times)
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current, **times)
    2.times { |team| match.players.create!(team:, seat: team, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    Matches::Game.new(match).start!
    match.reload
  end

  it "põe a carta sozinha na zona livre do centro, sem perguntar a zona" do
    match = chamberlain_match
    game = Matches::Game.new(match)
    game.respond!(0, { command: "summon", index: 0 })

    assert_equal "select_idlecmd", match.reload.prompt["type"]
    assert_equal CHAMBERLAIN, game.view(0)[:sides][0][:monsters][2][:code]
    assert_includes match.responses.map(&:bytes), [ 0, 0x04, 2 ].pack("C*")
  end

  def empty_match
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    2.times { |team| match.players.create!(team:, seat: team, deck: { main: [], extra: [] }) }
    match
  end

  it "a pergunta guarda a dica do que escolher" do
    match = empty_match
    hint = Duel::MessageParser::Message.new(type: Duel::MessageParser::HINT, payload: [ 3, 0, 502 ].pack("CCQ<"))
    select_card = Duel::MessageParser::Message.new(type: 15, payload: [ 0, 0, 1, 1, 0 ].pack("CCL<L<L<"))
    Duel::Session.any_instance.stubs(:start).returns([ hint, select_card ])
    Matches::Game.new(match).start!

    assert_equal [ "select_card", 502 ], match.reload.prompt.values_at("type", "hint")
  end

  def engine_message(type, payload) = Duel::MessageParser::Message.new(type:, payload: payload.b)
  let(:chaining) { engine_message(70, [ 74191942, 1, 8, 0, 1, 1, 8, 0, 74191942 << 20, 1 ].pack("L<CCL<L<CCL<Q<L<")) }
  let(:select_card) { engine_message(15, [ 0, 0, 1, 1, 0 ].pack("CCL<L<L<")) }

  it "guarda os eventos numerados e a corrente aberta, com o elo negado marcado" do
    match = empty_match
    turn = engine_message(Duel::MessageParser::NEW_TURN, [ 0 ].pack("C"))
    Duel::Session.any_instance.stubs(:start).returns([ turn, chaining, engine_message(75, [ 1 ].pack("C")), select_card ])
    Matches::Game.new(match).start!

    match.reload
    assert_equal [ [ 1, "turn" ], [ 2, "chain" ], [ 3, "chain_negated" ] ], match.events.map { |event| event.values_at("id", "type") }
    assert_equal [ [ 74191942, 1, true ] ], match.chain.map { |link| link.values_at("code", "link", "negated") }
  end

  it "o ataque guarda o código das cartas com a face para cima, lido da mesa na hora" do
    match = chamberlain_match
    game = Matches::Game.new(match)
    [ [ 0, { command: "summon", index: 0 } ], [ 0, { command: "end" } ], [ 1, { command: "summon", index: 0 } ],
      [ 1, { command: "battle" } ], [ 1, { command: "attack", index: 0 } ], [ 1, { indexes: [ 0 ] } ] ].each { |team, choice| game.respond!(team, choice) }

    attack = match.reload.events.find { |event| event["type"] == "attack" }
    assert_equal [ CHAMBERLAIN, CHAMBERLAIN ], [ attack.dig("attacker", "code"), attack.dig("target", "code") ]
  end

  it "alvo virado na declaração e para cima no fim da jogada: o código vem com a posição de agora" do
    game = Matches::Game.new(chamberlain_match)
    engine = Struct.new(:cards) { def query_location(*) = cards }.new([ nil, nil, { code: CHAMBERLAIN, position: 0x4 } ])
    event = { type: "attack", attacker: { controller: 1, location: 4, sequence: 0, position: 0x1 },
              target: { controller: 0, location: 4, sequence: 2, position: 0x8 } }

    game.instance_variable_get(:@session).define_singleton_method(:with_engine) { |&block| block.call(engine) }

    assert_equal [ CHAMBERLAIN, 0x4 ], game.send(:with_codes, event)[:target].values_at(:code, :position)
  end

  it "o alvo fica no último elo e a carta escolhida ganha o código, da mesa ou do movimento (GXP-149)" do
    match = empty_match
    game = Matches::Game.new(match)
    engine = Struct.new(:cards) { def query_location(*) = cards }.new([ nil, nil, { code: CHAMBERLAIN, position: 0x1 } ])
    game.instance_variable_get(:@session).define_singleton_method(:with_engine) { |&block| block.call(engine) }
    place = ->(controller, location, sequence) { { controller:, location:, sequence:, position: 0x1 } }

    game.send(:log, [
      { type: "chain", code: 9, **place.call(1, 8, 0), description: 0, link: 1 },
      { type: "target", cards: [ place.call(0, 4, 2) ] },
      { type: "selected", cards: [ place.call(0, 16, 0) ] },
      { type: "move", code: 7, from: place.call(0, 16, 0), to: place.call(0, 32, 0), reason: 0x40 }
    ])
    match.save!

    target, selected = match.reload.events.select { |event| %w[target selected].include?(event["type"]) }
    assert_equal [ CHAMBERLAIN, 7 ], [ target.dig("cards", 0, "code"), selected.dig("cards", 0, "code") ]
    assert_equal [ { "controller" => 0, "location" => 4, "sequence" => 2 } ], match.chain.last["targets"]
  end

  it "a matéria escolhida ganha o código dela, mesmo com outra embaixo do mesmo Xyz" do
    xyz = { code: 5, position: 0x1, overlay: [ 11, 22, 33 ] }
    engine = Struct.new(:xyz) { def query_location(_team, location) = location == 0x4 ? [ xyz ] : [] }.new(xyz)
    game = Matches::Game.new(empty_match)
    material = ->(position) { { controller: 0, location: 0x84, sequence: 0, position: } }
    moved = [ { type: "move", code: 33, from: material.call(2), to: { controller: 0, location: 0x10, sequence: 0, position: 1 } } ]

    assert_equal [ 22, 33 ], [ 1, 2 ].map { |position| game.send(:chosen_code, engine, material.call(position), moved)[:code] }
  end

  it "a escolha logo depois de uma revelação guarda as cartas que quem responde viu (GXP-236)" do
    match = empty_match
    confirm = engine_message(31, [ 0, 1, 9, 1, 1, 27 ].pack("CL<L<CCL<"))
    option = engine_message(14, [ 0, 2, 1, 2 ].pack("CCQ<Q<"))
    Duel::Session.any_instance.stubs(:start).returns([ confirm, option ])
    Matches::Game.new(match).start!

    assert_equal [ { "code" => 9, "controller" => 1, "location" => 1, "sequence" => 27 } ], match.reload.prompt["revealed"]
  end

  it "a revelação para o outro jogador não entra na escolha (GXP-236)" do
    match = empty_match
    confirm = engine_message(31, [ 1, 1, 9, 0, 1, 27 ].pack("CL<L<CCL<"))
    Duel::Session.any_instance.stubs(:start).returns([ confirm, engine_message(14, [ 0, 2, 1, 2 ].pack("CCQ<Q<")) ])
    Matches::Game.new(match).start!

    assert_not match.reload.prompt.key?("revealed")
  end

  it "o valor declarado fica na carta até ela sair do lugar ou voltar a zero (GXP-236)" do
    match = empty_match
    game = Matches::Game.new(match)
    engine = Struct.new(:cards) { def query_location(*) = cards }.new([ { code: 17_078_030, position: 0x5 } ])
    game.instance_variable_get(:@session).define_singleton_method(:with_engine) { |&block| block.call(engine) }
    place = ->(controller, location, sequence) { { controller:, location:, sequence:, position: 0x5 } }
    kept = -> { match.save! && match.reload.hints.map { |hint| hint.values_at("controller", "location", "sequence", "kind", "value") } }

    game.send(:log, [ { type: "hint", **place.call(0, 8, 0), kind: "number", value: 3000 },
                      { type: "hint", **place.call(1, 4, 2), kind: "turn", value: 1 },
                      { type: "hint", **place.call(0, 2, 0), kind: "number", value: 5 } ])
    assert_equal [ [ 0, 8, 0, "number", 3000 ], [ 1, 4, 2, "turn", 1 ] ], kept.call
    assert_equal 17_078_030, match.events.find { |event| event["type"] == "hint" }["code"]

    game.send(:log, [ { type: "hint", **place.call(1, 4, 2), kind: "turn", value: 2 },
                      { type: "move", code: 17_078_030, from: place.call(0, 8, 0), to: place.call(0, 16, 0), reason: 0x1 } ])
    assert_equal [ [ 1, 4, 2, "turn", 2 ] ], kept.call

    game.send(:log, [ { type: "hint", **place.call(1, 4, 2), kind: "turn", value: 0 } ])
    assert_empty kept.call
  end

  it "os efeitos em vigor acompanham o monstro que troca de zona, saem um por vez e não entram no histórico (GXP-342)" do
    match = empty_match
    game = Matches::Game.new(match)
    place = ->(controller, location, sequence) { { controller:, location:, sequence:, position: 0x1 } }
    note = ->(at, value, added: true) { { type: "note", **at, value:, added: } }
    kept = -> { match.save! && match.reload.hints.map { |hint| hint.values_at("controller", "location", "sequence", "kind", "value") } }

    game.send(:log, [ note.call(place.call(0, 4, 1), 3206), note.call(place.call(0, 4, 1), 3206), note.call({ controller: 1 }, 9) ])
    game.send(:log, [ note.call(place.call(0, 4, 1), 3206, added: false), note.call({ controller: 0 }, 9, added: false),
                      { type: "move", code: 7, from: place.call(0, 4, 1), to: place.call(1, 4, 3), reason: 0x40 } ])
    assert_equal [ [ 1, 4, 3, "note", 3206 ], [ 1, nil, nil, "note", 9 ] ], kept.call
    assert_equal [ "move" ], match.events.pluck("type")

    game.send(:log, [ { type: "move", code: 7, from: place.call(1, 4, 3), to: place.call(0, 16, 0), reason: 0x1 } ])
    assert_equal [ [ 1, nil, nil, "note", 9 ] ], kept.call
  end

  it "a contagem zero fica na carta que tem total de turnos, para mostrar 0 de 3 (GXP-321)" do
    match = empty_match
    game = Matches::Game.new(match)
    engine = Struct.new(:cards) { def query_location(*) = cards }.new([ { code: 72_302_403, position: 0x5 } ])
    game.instance_variable_get(:@session).define_singleton_method(:with_engine) { |&block| block.call(engine) }

    game.send(:log, [ { type: "hint", controller: 0, location: 8, sequence: 0, position: 0x5, kind: "turn", value: 0 } ])
    match.save!
    assert_equal [ [ 0, 8, 0, "turn", 0 ] ], match.reload.hints.map { |hint| hint.values_at("controller", "location", "sequence", "kind", "value") }
  end

  it "o prazo da pergunta é o da decisão ou o que sobra do banco do turno de quem joga" do
    travel_to(Time.zone.local(2026, 11, 15, 12)) do
      match = chamberlain_match
      assert_equal [ Time.current + 90.seconds, 300 ], [ match.deadline_at, match.turn_time_left ]

      travel 280.seconds
      Matches::Game.new(match).respond!(0, { command: "summon", index: 0 })
      assert_equal [ 20, Time.current + 20.seconds ], [ match.turn_time_left, match.deadline_at ]

      Matches::Game.new(match).respond!(0, { command: "end" })
      assert_equal [ 1, 300, Time.current + 90.seconds ], [ match.prompt_team, match.turn_time_left, match.deadline_at ]
    end
  end

  it "pergunta sem resposta no prazo: quem devia responder perde e a sala volta a esperar" do
    room = match.room
    assert_not Matches::Game.new(match).expire!

    travel_to(match.deadline_at + 1.second) do
      assert Matches::Game.new(match).expire!
    end
    assert_equal [ "finished", 1, "timeout" ], [ match.reload.status, match.winner_team, match.finish_reason ]
    assert_equal [ "waiting", [ false, false ] ], [ room.reload.status, room.players.pluck(:ready) ]
  end

  { [ 8000, 8000 ] => nil, [ 3000, 2900 ] => 0, [ 100, 8000 ] => 1 }.each do |lp, winner|
    it "passou do limite do duelo com #{lp.join(" x ")} de PV: #{winner ? "ganha o time #{winner}" : "empate"}" do
      match.update!(deadline_at: 2.hours.from_now)
      Duel::Engine.any_instance.stubs(:query_field).returns(lp.map { |points| { lp: points } })
      travel_to(match.started_at + 60.minutes + 1.second) do
        assert Matches::Game.new(match).expire!
      end
      assert_equal [ "finished", winner, "time_limit" ], [ match.reload.status, match.winner_team, match.finish_reason ]
    end
  end

  it "o tempo que o dono da sala escolheu vale: 30 s por decisão e banco de 2 min no turno" do
    travel_to(Time.zone.local(2026, 11, 15, 12)) do
      match = chamberlain_match(decision_seconds: 30, duel_minutes: 20)

      assert_equal [ Time.current + 30.seconds, 120 ], [ match.deadline_at, match.turn_time_left ]
      assert_equal Time.current + 20.minutes, match.ends_at
    end
  end

  it "sem limite de resposta nem de duelo, ninguém perde pelo relógio" do
    match = chamberlain_match(decision_seconds: nil, duel_minutes: nil)

    assert_nil match.deadline_at
    assert_nil match.ends_at
    travel_to(10.hours.from_now) { assert_not Matches::Game.new(match).expire! }
    assert match.reload.dueling?
  end

  it "quem desiste perde, e a sala volta a esperar" do
    Matches::Game.new(match).surrender!(0)

    assert_equal [ "finished", 1, "surrender", "waiting" ], [ match.reload.status, match.winner_team, match.finish_reason, match.room.status ]
  end

  it "a corrente resolvida sai da pilha e o log fica com os últimos eventos" do
    match = empty_match
    phases = Array.new(55) { engine_message(Duel::MessageParser::NEW_PHASE, [ 0x04 ].pack("S<")) }
    solved = [ engine_message(73, [ 1 ].pack("C")), engine_message(74, "") ]
    Duel::Session.any_instance.stubs(:start).returns([ chaining, *solved, *phases, select_card ])
    Matches::Game.new(match).start!

    match.reload
    assert_equal [ [], 58, Matches::Game::MAX_EVENTS, 9 ], [ match.chain, match.events_count, match.events.size, match.events.first["id"] ]
  end

  it "a mensagem de vitória encerra a partida; empate fica sem vencedor" do
    [ [ 1, 1 ], [ 2, nil ] ].each do |player, winner|
      match = empty_match
      win = Duel::MessageParser::Message.new(type: Duel::MessageParser::WIN, payload: [ player, 2 ].pack("CC"))
      Duel::Session.any_instance.stubs(:start).returns([ win ])
      Duel::Session.any_instance.stubs(:finished?).returns(true)
      Economy::DuelRewards.any_instance.stubs(:call)
      Matches::Game.new(match).start!

      assert_equal [ "finished", winner, nil, 2 ], [ match.reload.status, match.winner_team, match.prompt, match.win_reason ]
    end
  end

  it "a mesa de cada time vem da engine, com a pergunta só para quem responde" do
    game = Matches::Game.new(match.reload)
    first, second = [ 0, 1 ].map { |team| game.view(team) }

    assert_equal "select_idlecmd", first.dig(:prompt, :type)
    assert_nil second[:prompt]
    assert_equal first[:sides][0][:hand].size, second[:sides][0][:hand].count { |card| card[:hidden] }
  end

  def bot_match(character: "chumley", deck: [ CHAMBERLAIN ] * 40, bot_team: 0)
    match = Match.create!(mode: "1x1", banlist: false, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    decks = { bot_team => { character:, main: deck }, 1 - bot_team => { main: [ CHAMBERLAIN ] * 40 } }
    decks.sort.each { |team, player| match.players.create!(team:, seat: team, character: player[:character], deck: { main: player[:main], extra: [] }) }
    match
  end

  it "o computador joga o turno dele sozinho e deixa a pergunta para o jogador" do
    match = bot_match
    Matches::Game.new(match).start!

    assert_equal [ 1, 2 ], [ match.prompt_team, match.turn ]
    assert_equal 1, Matches::Game.new(match).view(1)[:sides][0][:monsters].compact.size
  end

  it "o computador joga no nível do personagem e conhece o deck dele inteiro, com o Extra" do
    match = bot_match
    match.players.find_by!(team: 0).update!(deck: { main: [ CHAMBERLAIN ] * 40, extra: [ 1 ] })
    chumley = Characters::Roster.find("chumley")
    Bots::Player.expects(:new).with { |skill:, codes:, **| [ skill, codes ] == [ chumley.skill, ([ CHAMBERLAIN ] * 40) + [ 1 ] ] }
                .returns(stub(choose: { command: "end" }))
    Matches::Game.new(match.reload).start!

    assert_operator chumley.skill, :<, 3
  end

  it "o personagem que ensaia o turno joga com o computador que ensaia" do
    character = Characters::Roster.find("chumley")
    Characters::Roster.stubs(:find).with("chumley").returns(character.with(rehearses: true))
    Bots::Planner.any_instance.expects(:choose).at_least_once.returns({ command: "end" })

    match = bot_match
    Matches::Game.new(match).start!
    assert_equal [ 1, 2 ], [ match.prompt_team, match.turn ]
  end

  it "contra o computador, cada ação dele que muda a mesa vira um quadro da mesa do jogador, sem a pergunta" do
    duel = bot_match
    Matches::Game.new(duel).start!

    frames = duel.reload.frames
    types = frames.map { |frame| frame.dig("view", "events").pluck("type") }
    assert_equal [ [ 1 ], false ], [ frames.map { |frame| frame.dig("view", "you") }.uniq, frames.any? { |frame| frame["view"].key?("prompt") } ]
    assert(types.none? { |step| (step - %w[phase turn]).empty? })
    assert_not_empty types.flatten & %w[summon set]
    assert_equal frames.pluck("step").sort, frames.pluck("step").uniq
  end

  it "quando o computador é o segundo, os quadros são da mesa de quem começou, e nenhum evento aparece em dois" do
    duel = bot_match(bot_team: 1)
    game = Matches::Game.new(duel)
    game.start!
    game.respond!(0, { command: "end" })
    views = duel.reload.frames.pluck("view")
    ids = views.flat_map { |view| view["events"].pluck("id") }

    assert_equal [ 0 ], views.pluck("you").uniq
    assert_equal ids.uniq, ids
  end

  it "a jogada seguinte do jogador troca os quadros pelos da resposta do computador, e a sala não guarda quadros" do
    duel = bot_match
    game = Matches::Game.new(duel)
    game.start!
    last = duel.reload.frames.last["step"]

    game.respond!(1, { command: "summon", index: 0 })
    assert_equal [], duel.reload.frames
    game.respond!(1, { command: "end" })
    assert(duel.reload.frames.pluck("step").all? { |step| step > last })
    assert_not_empty duel.frames
    assert_equal [], match.frames
  end

  it "quando a engine recusa a jogada do computador, ele tenta ao acaso entre as válidas" do
    Bots::Planner.any_instance.stubs(:rehearse).returns([])
    Bots::Player.any_instance.stubs(:choose).returns({ command: "voar" })
    match = bot_match
    Matches::Game.new(match).start!

    assert_equal 1, match.prompt_team
  end

  it "o computador desiste quando nenhuma jogada vale, e o jogador vence" do
    Bots::Planner.any_instance.stubs(:rehearse).returns([])
    Bots::Player.any_instance.stubs(:choose).returns({ command: "voar" })
    Bots::Player.any_instance.stubs(:guess).returns({ command: "voar" })
    match = bot_match
    Matches::Game.new(match).start!

    assert_equal [ "finished", 1, "surrender", nil ], [ match.status, match.winner_team, match.finish_reason, match.prompt ]
  end

  it "o computador que repete a mesma jogada sem fim desiste, e o pedido do jogador não fica preso" do
    stub_const(Matches::Game, :BOT_ANSWERS, 60) do
      Bots::Player.any_instance.stubs(:best_attack).returns([ 0 ])
      match = bot_match(character: "titan", deck: [ PANTHER_WARRIOR ] * 40)
      game = Matches::Game.new(match)
      game.start!
      game.respond!(1, { command: "end" })

      assert_equal [ "finished", 1, "surrender" ], [ match.status, match.winner_team, match.finish_reason ]
    end
  end
end
