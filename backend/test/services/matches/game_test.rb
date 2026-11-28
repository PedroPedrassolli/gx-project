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
    assert(match.responses.all? { |response| response.bytes == Matches::Game::PASS })
  end

  CHAMBERLAIN = 44_430_454 # monstro normal de nível 3, do deck inicial

  it "com 'sempre perguntar', a corrente sem opção vira pergunta para aquele jogador" do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    2.times { |team| match.players.create!(team:, seat: team, chain_mode: team == 0 ? "always" : "auto", deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    Matches::Game.new(match).start!

    assert_equal [ "select_chain", 0, [] ], [ match.prompt["type"], match.prompt_team, match.prompt["chains"] ]
    # O outro continua com o passe automático.
    assert(match.responses.all? { |response| response.team == 1 })
  end

  # A pergunta de corrente montada à mão: spe_count é quantas cartas têm motivo para responder
  # naquele momento (a engine conta); chains, o que dá para encadear.
  def chain_prompt(player, spe_count:, chains: [ { code: 73_915_051 } ], forced: false)
    { type: :select_chain, player:, spe_count:, forced:, hint_timing: 0, hint_timing_other: 0, chains: }
  end

  it "na corrente, passa sozinho quando nenhuma carta tem motivo para responder, como o modo Automático" do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    match.players.create!(team: 0, seat: 0, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] })
    match.players.create!(team: 1, seat: 1, chain_mode: "always", deck: { main: [ CHAMBERLAIN ] * 40, extra: [] })
    game = Matches::Game.new(match)

    # Só a carta que dá para ativar a qualquer hora, fora do momento sugerido: passa.
    assert_equal Matches::Game::PASS, game.send(:automatic, chain_prompt(0, spe_count: 0))
    # Com motivo (resposta ao que aconteceu, ou o momento sugerido), ou obrigatória: pergunta.
    assert_nil game.send(:automatic, chain_prompt(0, spe_count: 1))
    assert_nil game.send(:automatic, chain_prompt(0, spe_count: 0, forced: true))
    # "Sempre" (GXP-84) vê toda janela, até a sem nada para encadear.
    assert_nil game.send(:automatic, chain_prompt(1, spe_count: 0))
    assert_nil game.send(:automatic, chain_prompt(1, spe_count: 0, chains: []))
    # "Nunca" (GXP-145) passa até a com motivo; a obrigatória continua perguntando.
    match.players.find { |player| player.team == 1 }.update!(chain_mode: "never")
    assert_equal Matches::Game::PASS, game.send(:automatic, chain_prompt(1, spe_count: 1))
    assert_nil game.send(:automatic, chain_prompt(1, spe_count: 1, forced: true))
  end

  it "no Automático, não pergunta para encadear no próprio efeito, a menos que o jogador peça" do
    # O último elo da corrente é do jogador 0.
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current,
                          chain: [ { code: 1, controller: 1, location: 0x8, sequence: 0 }, { code: 2, controller: 0, location: 0x8, sequence: 1 } ])
    2.times { |team| match.players.create!(team:, seat: team, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    game = Matches::Game.new(match)

    assert_equal Matches::Game::PASS, game.send(:automatic, chain_prompt(0, spe_count: 1))
    assert_nil game.send(:automatic, chain_prompt(1, spe_count: 1))
    # Com "Encadear nos meus efeitos: perguntar" (GXP-146), ou no Sempre, pergunta.
    match.players.find { |player| player.team == 0 }.update!(self_chain: true)
    assert_nil game.send(:automatic, chain_prompt(0, spe_count: 1))
    match.players.find { |player| player.team == 0 }.update!(self_chain: false, chain_mode: "always")
    assert_nil game.send(:automatic, chain_prompt(0, spe_count: 1))
  end

  it "a ordem dos efeitos que ativam juntos fica com a engine, a menos que o jogador queira escolher" do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    2.times { |team| match.players.create!(team:, seat: team, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    game = Matches::Game.new(match)
    order = { type: :sort_chain, player: 0, cards: [ { code: 1 }, { code: 2 } ] }

    # Automática (GXP-148): a ordem em que a engine mandou, a mesma resposta do computador.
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
    assert_equal Matches::Game::PASS, game.send(:automatic, chain_prompt(1, spe_count: 0, chains: []))
  end

  # Partida previsível: semente fixa e 40 cópias do mesmo monstro normal nos dois decks.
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

  # Partida com decks vazios, para testar só o que a partida faz com as mensagens.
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
  # A corrente com o Painful Choice (74191942) no elo 1 e uma pergunta para terminar.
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

  # Achado do robô (300 duelos, semente 1024): quando a jogada declara o ataque e vira o alvo
  # de uma vez, o código vinha com a posição da declaração (virado), como carta escondida.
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

    # O alvo continua na mesa; a escolhida foi banida na mesma jogada.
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

  it "o prazo da pergunta é o da decisão ou o que sobra do banco do turno de quem joga" do
    travel_to(Time.zone.local(2026, 11, 15, 12)) do
      match = chamberlain_match
      assert_equal [ Time.current + 90.seconds, 300 ], [ match.deadline_at, match.turn_time_left ]

      travel 280.seconds
      Matches::Game.new(match).respond!(0, { command: "summon", index: 0 })
      assert_equal [ 20, Time.current + 20.seconds ], [ match.turn_time_left, match.deadline_at ]

      # Fim do turno: a vez passa e o banco volta inteiro.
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

  it "passou do limite do duelo: ganha quem tem mais PV, e PV iguais dão empate" do
    match.update!(deadline_at: 2.hours.from_now)
    travel_to(match.started_at + 60.minutes + 1.second) do
      assert Matches::Game.new(match).expire!
    end
    assert_equal [ "finished", nil, "time_limit" ], [ match.reload.status, match.winner_team, match.finish_reason ]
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

  # O computador no lugar 0 (Chumley), com 40 monstros normais; o outro lado é um jogador.
  def bot_match
    match = Match.create!(mode: "1x1", banlist: false, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    match.players.create!(team: 0, seat: 0, character: "chumley", deck: { main: [ CHAMBERLAIN ] * 40, extra: [] })
    match.players.create!(team: 1, seat: 1, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] })
    match
  end

  it "o computador joga o turno dele sozinho e deixa a pergunta para o jogador" do
    match = bot_match
    Matches::Game.new(match).start!

    assert_equal [ 1, 2 ], [ match.prompt_team, match.turn ]
    assert_equal 1, Matches::Game.new(match).view(1)[:sides][0][:monsters].compact.size
  end

  it "contra o computador, cada ação dele que muda a mesa vira um quadro da mesa do jogador, sem a pergunta" do
    duel = bot_match
    Matches::Game.new(duel).start!

    frames = duel.reload.frames
    types = frames.map { |frame| frame.dig("view", "events").pluck("type") }
    assert_equal [ [ 1 ], false ], [ frames.map { |frame| frame.dig("view", "you") }.uniq, frames.any? { |frame| frame["view"].key?("prompt") } ]
    assert(types.none? { |step| (step - %w[phase turn]).empty? })
    assert_includes types.flatten, "summon"
    assert_equal frames.pluck("step").sort, frames.pluck("step").uniq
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
    Bots::Player.any_instance.stubs(:choose).returns({ command: "voar" })
    match = bot_match
    Matches::Game.new(match).start!

    assert_equal 1, match.prompt_team
  end

  it "o computador desiste quando nenhuma jogada vale, e o jogador vence" do
    Bots::Player.any_instance.stubs(:choose).returns({ command: "voar" })
    Bots::Player.any_instance.stubs(:guess).returns({ command: "voar" })
    match = bot_match
    Matches::Game.new(match).start!

    assert_equal [ "finished", 1, "surrender", nil ], [ match.status, match.winner_team, match.finish_reason, match.prompt ]
  end
end
