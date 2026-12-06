require "test_helper"

class Duel::CardRulesTest < ActiveSupport::TestCase
  AXE_OF_DESPAIR = 40_619_825
  BOOK_OF_TAIYOU = 38_699_854
  DARK_MAGICIAN = 46_986_414
  BLUE_EYES = 89_631_139
  DOUBLE_COSTON = 44_436_472
  KAISER_SEA_HORSE = 17_444_133
  GUARDIAN_ANGEL_JOAN = 68_007_326
  ANCIENT_GEAR_GOLEM = 83_104_731
  MIRROR_FORCE = 44_095_762
  MAGIC_CYLINDER = 62_279_055
  CONVULSION_OF_NATURE = 62_966_332
  DARK_EFFIGY = 81_755_371
  TACTICAL_ESPIONAGE_EXPERT = 89_698_120
  GEMINI_ELF = 69_140_098
  TRAP_HOLE = 4_206_964
  DECK_TOP = 38
  HAND = Duel::Query::HAND
  MZONE = Duel::Query::MONSTERS
  SZONE = Duel::Query::SPELLS
  DECK = Duel::Query::DECK
  UP = DuelPuzzle::FACE_UP_ATTACK
  DOWN = DuelPuzzle::FACE_DOWN_DEFENSE

  before { Duel::Engine.any_instance.expects(:record_error).never }

  def both_positions(card)
    [ [ 0, card, HAND, 0, DOWN ], [ 0, DARK_MAGICIAN, MZONE, 0, DOWN ], [ 0, DARK_MAGICIAN, MZONE, 1, UP ],
      [ 1, BLUE_EYES, MZONE, 0, DOWN ], [ 1, BLUE_EYES, MZONE, 1, UP ] ]
  end

  def activate(puzzle, code)
    idle = puzzle.next_prompt
    assert_equal :select_idlecmd, idle[:type]
    index = idle[:activatable].index { |card| card[:code] == code }
    assert index, "a carta #{code} devia aparecer para ativar"
    puzzle.choose(idle, command: "activate", index:)
    puzzle.next_prompt
  end

  def places(prompt) = prompt[:cards].map { |card| card.values_at(:controller, :sequence) }.sort

  it "equipamento só vai para monstro com a face para cima" do
    puzzle = DuelPuzzle.new(both_positions(AXE_OF_DESPAIR)).start
    targets = activate(puzzle, AXE_OF_DESPAIR)

    assert_equal :select_card, targets[:type]
    assert_equal [ [ 0, 1 ], [ 1, 1 ] ], places(targets)
    puzzle.choose(targets, indexes: [ targets[:cards].index { |card| card[:controller].zero? } ])
    puzzle.next_prompt
    assert_equal 3500, puzzle.query_location(0, MZONE)[1][:atk]
  end

  it "sem monstro com a face para cima, o equipamento só pode ser baixado" do
    puzzle = DuelPuzzle.new([ [ 0, AXE_OF_DESPAIR, HAND, 0, DOWN ], [ 0, DARK_MAGICIAN, MZONE, 0, DOWN ],
                              [ 1, BLUE_EYES, MZONE, 0, DOWN ] ]).start
    idle = puzzle.next_prompt

    assert_not idle[:activatable].any? { |card| card[:code] == AXE_OF_DESPAIR }
    assert idle[:ssetable].any? { |card| card[:code] == AXE_OF_DESPAIR }
  end

  it "o Book of Taiyou mira o monstro virado para baixo" do
    puzzle = DuelPuzzle.new(both_positions(BOOK_OF_TAIYOU)).start
    targets = activate(puzzle, BOOK_OF_TAIYOU)

    assert_equal [ [ 0, 0 ], [ 1, 0 ] ], places(targets)
  end

  it "um monstro que vale 2 tributos basta sozinho para a Invocação-Tributo de um nível 7" do
    [ [ DOUBLE_COSTON, DARK_MAGICIAN ], [ KAISER_SEA_HORSE, GUARDIAN_ANGEL_JOAN ], [ DARK_EFFIGY, DARK_MAGICIAN ] ].each do |tribute, summoned|
      puzzle = DuelPuzzle.new([ [ 0, summoned, HAND, 0, DOWN ], [ 0, tribute, MZONE, 0, UP ] ]).start
      idle = puzzle.next_prompt
      index = idle[:summonable].index { |card| card[:code] == summoned }
      assert index, "o nível 7 devia aparecer para invocar só com #{tribute} em campo"
      puzzle.choose(idle, command: "summon", index:)
      tributes = puzzle.next_prompt

      assert_equal [ :select_tribute, [ 2 ] ], [ tributes[:type], tributes[:cards].pluck(:release_param) ]
      puzzle.choose(tributes, indexes: [ 0 ])
      puzzle.next_prompt
      assert_equal [ summoned ], puzzle.query_location(0, MZONE).filter_map { |card| card&.dig(:code) }
    end
  end

  it "na Invocação-Normal do Tactical Espionage Expert, o oponente não ativa armadilha em resposta" do
    summon = lambda do |code|
      puzzle = DuelPuzzle.new([ [ 0, code, HAND, 0, DOWN ], [ 1, TRAP_HOLE, SZONE, 0, DOWN ] ]).start
      idle = puzzle.next_prompt
      puzzle.choose(idle, command: "summon", index: idle[:summonable].index { |card| card[:code] == code })
      puzzle.next_prompt
    end

    assert_equal [ TRAP_HOLE ], summon.call(GEMINI_ELF)[:chains].pluck(:code)
    assert_equal :select_idlecmd, summon.call(TACTICAL_ESPIONAGE_EXPERT)[:type]
  end

  it "com o Ancient Gear Golem atacando, o oponente não pode ativar armadilhas" do
    puzzle = DuelPuzzle.new([ [ 1, ANCIENT_GEAR_GOLEM, MZONE, 0, UP ], [ 0, MIRROR_FORCE, SZONE, 0, DOWN ],
                              [ 0, MAGIC_CYLINDER, SZONE, 1, DOWN ] ]).start
    puzzle.choose(puzzle.next_prompt, command: "end")
    puzzle.choose(puzzle.next_prompt, command: "battle")
    battle = puzzle.next_prompt
    puzzle.choose(battle, command: "attack", index: battle[:attackable].index { |card| card[:code] == ANCIENT_GEAR_GOLEM })

    assert_equal :select_battlecmd, puzzle.next_prompt[:type]
    assert_equal 5000, puzzle.query_field[0][:lp]
  end

  it "com a Convulsion of Nature, a carta do topo de cada Deck fica à mostra para os dois" do
    puzzle = DuelPuzzle.new([ [ 0, CONVULSION_OF_NATURE, SZONE, 0, UP ], [ 1, DARK_MAGICIAN, DECK, 1, DOWN ] ]).start
    announced = puzzle.advance.select { |message| message.type == DECK_TOP }
                      .to_h { |message| message.payload.unpack("CL<L<").values_at(0, 2) }

    assert puzzle.deck_reversed
    assert_equal({ 0 => DuelPuzzle::FILLER, 1 => DARK_MAGICIAN }, announced)
    assert_equal [ DuelPuzzle::FILLER, DARK_MAGICIAN ], Duel::View.new(puzzle, 1).sides.pluck(:deck_top)
  end
end
