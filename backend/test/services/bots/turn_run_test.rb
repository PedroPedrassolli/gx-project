require "test_helper"

class Bots::TurnRunTest < ActiveSupport::TestCase
  GEMINI_ELF = 69_140_098
  MYSTIC_TOMATO = 83_011_277
  POLYMERIZATION = 24_094_653
  DIVINE_WRATH = 49_010_598
  ZONE_EATER = 86_100_785
  SPELLS = Duel::Query::SPELLS
  HAND = Duel::Query::HAND
  MZONE = Duel::Query::MONSTERS
  UP = DuelPuzzle::FACE_UP_ATTACK
  DOWN = DuelPuzzle::FACE_DOWN_DEFENSE
  WIN = Bots::TurnRun::WIN

  let(:useless) { Array.new(2) { { main: [ POLYMERIZATION ] * 40, extra: [] } } }

  def run_turn(cards, opening: [], **options)
    session = PuzzleSession.new(cards, turn: 2, decks: useless, **options)
    rehearsal = Bots::Rehearsal.new(session:, runs: 1, team: 1, random: Random.new(1), codes: [])
    session.rehearse(1) do |engine, messages|
      result = Bots::TurnRun.new(engine, messages, rehearsal, daring: 0, turn: 2, phase: "main1").play(opening)
      yield(result, engine)
    end
  end

  def move(command, **choice)
    prompt = { type: :select_idlecmd, summonable: [ { code: GEMINI_ELF, controller: 1, location: HAND } ], msetable: [ { code: GEMINI_ELF, controller: 1, location: HAND } ] }
    Bots::Move.new(prompt, { command:, **choice }, 1)
  end

  def commands(result) = result.steps.filter_map { |step| step.choice[:command] }

  it "joga o próprio turno e o seguinte do oponente, que invoca uma carta desconhecida e ataca" do
    run_turn([]) do |result, engine|
      assert_equal [ %w[end], [ 8000, 6300 ] ], [ commands(result), engine.query_field.pluck(:lp) ]
      assert_equal Bots::TableScore.call(engine, 1), result.score
    end
  end

  it "o oponente ataca também com o que já está à vista" do
    run_turn([ [ 0, GEMINI_ELF, MZONE, 0, UP ] ]) do |_result, engine|
      assert_equal 8000 - 1900 - 1700, engine.query_field.second[:lp]
    end
  end

  it "no turno do oponente, não anula o próprio efeito" do
    cards = [ [ 0, GEMINI_ELF, MZONE, 0, UP ], [ 1, MYSTIC_TOMATO, MZONE, 0, DOWN ], [ 1, DIVINE_WRATH, SPELLS, 0, DOWN ], [ 1, POLYMERIZATION, HAND, 0, DOWN ] ]
    decks = Array.new(2) { { main: [ MYSTIC_TOMATO, POLYMERIZATION ] * 20, extra: [] } }

    run_turn(cards, decks:, opening: [ move("end") ]) do |_result, engine|
      assert_includes engine.query_table(1, SPELLS).compact.pluck(:code), DIVINE_WRATH
    end
  end

  it "vencer vale mais que qualquer mesa, quanto antes melhor, e perder vale menos que qualquer uma" do
    run_turn([ [ 1, GEMINI_ELF, HAND, 0, DOWN ] ], starting_lp: 1900) { |result, _engine| assert_equal WIN - 2, result.score }
    run_turn([ [ 0, GEMINI_ELF, MZONE, 0, UP ] ], starting_lp: 1900) { |result, _engine| assert_equal(-WIN, result.score) }
  end

  it "segue as jogadas de abertura, pula a que não dá mais e depois joga pela regra" do
    opening = [ move("mset", index: 0), move("summon", index: 0), move("battle") ]

    run_turn([ [ 1, GEMINI_ELF, HAND, 0, DOWN ] ], opening:) { |result, _engine| assert_equal %w[mset battle main2 end], commands(result) }
    run_turn([ [ 1, GEMINI_ELF, HAND, 0, DOWN ] ], opening: opening.last(2)) { |result, _engine| assert_equal %w[summon battle attack main2 end], commands(result) }
  end

  it "a batalha é sempre pela regra: a abertura guarda o que se fez antes e depois dela, nunca os ataques" do
    run_turn([ [ 1, GEMINI_ELF, HAND, 0, DOWN ] ]) do |result, _engine|
      moves = result.steps.map { |step| [ step.question.first, step.move.nil? ] }.uniq

      assert_equal [ [ :select_idlecmd, false ], [ :select_battlecmd, true ] ], moves
    end
  end

  it "depois da resposta que não veio, ainda acha o comando seguinte da abertura" do
    answer = Bots::Move.new({ type: :select_yesno }, { yes: true }, 1)

    run_turn([ [ 1, GEMINI_ELF, HAND, 0, DOWN ] ], opening: [ answer, move("mset", index: 0) ]) { |result, _engine| assert_equal "mset", commands(result).first }
  end

  it "a jogada livre no meio da abertura fica por conta de quem ensaia, e as outras continuam" do
    opening = [ Bots::Move::ANYTHING, move("end") ]

    run_turn([ [ 1, GEMINI_ELF, HAND, 0, DOWN ] ], opening:) { |result, _engine| assert_equal %w[summon end], commands(result) }
  end

  it "para o ensaio que não acaba nunca, e dá nota à mesa como ela está" do
    stub_const(Bots::TurnRun, :MAX_ANSWERS, 6) do
      run_turn([ [ 1, GEMINI_ELF, HAND, 0, DOWN ] ]) do |result, engine|
        assert_equal [ "summon", Bots::TableScore.call(engine, 1) ], [ commands(result).first, result.score ]
        assert_equal 8000, engine.query_field.second[:lp]
      end
    end
  end

  it "para o ensaio quando a engine não aceita nenhuma resposta" do
    Bots::TrialPlayer.any_instance.stubs(:select_idlecmd).returns({ command: "voar" })
    Bots::Player.any_instance.stubs(:choose).returns({ command: "voar" })

    run_turn([]) { |result, engine| assert_equal [ [], Bots::TableScore.call(engine, 1) ], [ result.steps, result.score ] }
  end

  it "se a engine recusa a primeira resposta, tenta outra e segue o ensaio" do
    Bots::TrialPlayer.any_instance.stubs(:choose).returns({ command: "summon", index: 9 }, { command: "end" })

    run_turn([]) { |result, _engine| assert_equal %w[end], commands(result) }
  end

  it "a Zone Eater virada do oponente, que no ensaio é uma carta desconhecida, não dá erro no fim do turno" do
    Duel::Engine.any_instance.expects(:record_error).never

    run_turn([ [ 0, ZONE_EATER, MZONE, 0, DOWN ] ]) { |result, _engine| assert_equal %w[end], commands(result) }
  end
end
