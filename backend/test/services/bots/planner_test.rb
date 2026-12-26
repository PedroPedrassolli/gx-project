require "test_helper"

class Bots::PlannerTest < ActiveSupport::TestCase
  GEMINI_ELF = 69_140_098
  DARK_CORE = 70_231_910
  MIRROR_FORCE = 44_095_762
  MONSTERS = Duel::Query::MONSTERS

  let(:decks) { [ { main: [ GEMINI_ELF, DARK_CORE ] * 20, extra: [] }, { main: [ GEMINI_ELF ] * 40, extra: [] } ] }
  let(:session) { Duel::Session.new(id: "ensaio", seed: [ 1, 2, 3, 4 ], decks:, cache: Duel::EngineCache.new(4), destiny_draw: false) }
  let(:options) { { team: 0, skill: 3, random: Random.new(1), codes: decks[0][:main] } }
  let(:planner) { Bots::Planner.new(session:, **options) }

  def first_turn(bot)
    messages = session.start
    30.times do
      break if messages.any? { |message| message.type == Duel::MessageParser::NEW_TURN && message.payload.getbyte(0) == 1 }

      prompt = Duel::MessageParser.prompt(messages.last)
      phase = messages.reverse.find { |message| message.type == Duel::MessageParser::NEW_PHASE }&.payload&.unpack1("S<")
      @phase = phase || @phase
      choice = prompt[:type] == :select_chain ? { index: -1 } : bot.choose(view(prompt))
      messages = session.respond(Duel::ResponseEncoder.encode(prompt[:type], choice))
    end
    session.with_engine { |engine| engine.query_location(0, MONSTERS).compact.pluck(:code) }
  end

  def view(prompt)
    session.with_engine { |engine| Bots::Glance.view(engine, 0, turn: 1, turn_team: 0, phase: Duel::View.phase_name(@phase), prompt:) }
  end

  def idle(code, **view)
    { turn: 1, turn_team: 0, phase: "main1", sides: [], prompt: { type: :select_idlecmd, summonable: [ { code:, controller: 0 } ] }, **view }
  end

  def step(code, choice)
    Bots::Rehearsal::Step.new(question: Bots::Rehearsal.question(idle(code)[:prompt], 0), move: nil, choice:)
  end

  def plays_by_rule = Bots::Player.any_instance.stubs(:choose).returns(:pela_regra)

  it "pela regra simples, bane o próprio monstro com a Dark Core" do
    assert_empty first_turn(Bots::Player.new(**options))
  end

  it "ensaiando o turno, invoca e termina com o monstro na mesa" do
    planner.stubs(:normal_summon).raises("a invocação vem do ensaio, não da regra")

    assert_equal [ GEMINI_ELF ], first_turn(planner)
  end

  describe "quando o ensaio não acha jogada" do
    let(:decks) { [ { main: [ GEMINI_ELF, MIRROR_FORCE ] * 20, extra: [] }, { main: [ GEMINI_ELF ] * 40, extra: [] } ] }

    it "invoca, baixa a armadilha e encerra o turno pela regra" do
      planner.stubs(:rehearse).returns([])

      assert_equal [ GEMINI_ELF ], first_turn(planner)
      assert_equal [ MIRROR_FORCE ], session.with_engine { |engine| engine.query_location(0, Duel::Query::SPELLS).compact.pluck(:code) }.uniq
    end
  end

  it "segue as jogadas do ensaio na ordem, pulando a pergunta que não veio" do
    plays_by_rule
    Bots::Rehearsal.any_instance.stubs(:best_steps).returns([ step(1, :a), step(2, :b), step(3, :c), step(4, :d) ], [])

    assert_equal %i[a b d pela_regra], ([ 1, 2, 4, 5 ].map { |code| planner.choose(idle(code)) })
  end

  describe "quando a mão não é a do ensaio" do
    let(:rehearsed) { hand(GEMINI_ELF, MIRROR_FORCE) }
    let(:choice) { { command: "sset", index: 1 } }

    before do
      plays_by_rule
      move = Bots::Move.new(rehearsed, choice, 0)
      planned = Bots::Rehearsal::Step.new(question: Bots::Rehearsal.question(rehearsed, 0), move:, choice:)
      Bots::Rehearsal.any_instance.stubs(:best_steps).returns([ planned ], [])
    end

    def hand(*codes) = { type: :select_idlecmd, summonable: [], ssetable: codes.map { |code| { code:, controller: 0 } } }

    it "baixa a mesma carta, que mudou de lugar na lista" do
      assert_equal({ command: "sset", index: 2 }, planner.choose(idle(1, prompt: hand(DARK_CORE, GEMINI_ELF, MIRROR_FORCE))))
    end

    it "não baixa outra carta no lugar da que falta" do
      assert_equal :pela_regra, planner.choose(idle(1, prompt: hand(GEMINI_ELF, DARK_CORE)))
    end
  end

  it "ensaia até 4 vezes por turno, com 3 segundos para o turno, e volta a ensaiar no turno seguinte" do
    plays_by_rule
    now = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    Bots::Rehearsal.any_instance.expects(:best_steps).with { |_old, deadline:, **| deadline.between?(now + 3, now + 4) }.times(5).returns([ step(1, :a) ])

    assert_equal %i[a a a a pela_regra pela_regra a], ([ 1, 1, 1, 1, 1, 1, 3 ].map { |turn| planner.choose(idle(1, turn:)) })
  end

  it "o que sobrou do ensaio de um turno não vale no seguinte" do
    plays_by_rule
    Bots::Rehearsal.any_instance.expects(:best_steps).with([], anything).twice.returns([ step(1, :a), step(2, :velha) ], [])

    assert_equal %i[a pela_regra], [ planner.choose(idle(1)), planner.choose(idle(2, turn: 3)) ]
  end

  it "quem joga o melhor que sabe ensaia 40 vezes, o nível do meio, 12, e o mais fácil, 5" do
    seen = []
    Bots::Rehearsal.stubs(:new).with { |runs:, **| seen << runs }
    [ 1, 2, 3 ].each { |skill| Bots::Planner.new(session:, **options, skill:) }

    assert_equal [ 5, 12, 40 ], seen
  end

  it "quando o duelo sai diferente do ensaio, ensaia de novo a partir do que faltava jogar" do
    left = [ step(3, :c), step(4, :d) ]
    Bots::Rehearsal.any_instance.expects(:best_steps).with([], anything).returns([ step(1, :a), *left ])
    Bots::Rehearsal.any_instance.expects(:best_steps).with(left, anything).returns([ step(9, :novo) ])

    assert_equal %i[a novo], ([ 1, 9 ].map { |code| planner.choose(idle(code)) })
  end

  it "ensaia também na batalha e na segunda fase principal, mas não numa pergunta no meio da jogada" do
    plays_by_rule
    Bots::Rehearsal.any_instance.expects(:best_steps).twice.returns([ step(1, :a) ])

    assert_equal [ :a, :a ], (%w[battle main2].map { |phase| planner.choose(idle(1, phase:)) })
    assert_equal :pela_regra, planner.choose(idle(1, prompt: { type: :select_yesno }))
  end

  it "no turno do oponente, responde pela regra, sem ensaiar" do
    plays_by_rule
    Bots::Rehearsal.any_instance.expects(:best_steps).never

    assert_equal :pela_regra, planner.choose(idle(1, turn_team: 1))
  end

  it "se o ensaio quebra, avisa no log e joga pela regra, sem parar o duelo" do
    Bots::Rehearsal.any_instance.stubs(:best_steps).raises(RuntimeError, "quebrou")
    Rails.logger.expects(:error).with("O ensaio do computador falhou: RuntimeError: quebrou").at_least_once

    assert_empty first_turn(planner)
  end

  it "depois de muitas jogadas no mesmo turno, encerra" do
    planner.stubs(:rehearse).returns([])
    prompt = Duel::MessageParser.prompt(session.start.last)
    until prompt[:type] == :select_idlecmd
      prompt = Duel::MessageParser.prompt(session.respond(Duel::ResponseEncoder.encode(prompt[:type], { index: -1 })).last)
    end
    @phase = 0x04
    idle = view(prompt)
    choices = Array.new(17) { planner.choose(idle)[:command] }

    assert_equal [ "summon", "end" ], [ choices.first, choices.last ]
  end
end
