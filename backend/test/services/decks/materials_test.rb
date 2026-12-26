require "test_helper"

class Decks::MaterialsTest < ActiveSupport::TestCase
  def monster(name = "Monstro", types: %w[Effect], **card) = Decks::Traits.new(Card.new(name:, card_type: "Monster", monster_types: types, **card), [])
  def materials(text, type) = Decks::Materials.new(monster("Alvo", types: [ type ], text:))

  it "cada material da Fusão precisa de um monstro que sirva" do
    fusion = materials("\"Gem-Knight Garnet\" + 1 Rock monster", "Fusion")
    garnet, rock = monster("Gem-Knight Garnet", race: "Pyro"), monster("Pedra", race: "Rock")

    assert fusion.in?([ garnet, rock ])
    refute fusion.in?([ garnet ])
    assert fusion.accepts?(rock)
    refute fusion.accepts?(monster("Outro", race: "Fiend"))
  end

  it "o Sincro separa o Regulador dos outros, cada um com a sua condição" do
    goddess = materials("1 LIGHT Tuner + 2+ non-Tuner DARK monsters", "Synchro")
    light, dark = [ "LIGHT", "DARK" ].map { |card_attribute| monster(types: %w[Tuner], card_attribute:) }

    assert_equal [ true, false ], [ goddess.tuner?(light), goddess.tuner?(dark) ]
    assert_equal [ true, false ], [ goddess.other?(monster(card_attribute: "DARK")), goddess.other?(monster(card_attribute: "LIGHT")) ]
    refute goddess.other?(dark)
    assert materials("\"Junk Synchron\" + 1 or more non-Tuner monsters", "Synchro").tuner?(monster("Junk Synchron", types: %w[Tuner]))
  end

  it "separa os monstros que servem para cada parte e quantos ela pede" do
    machine, dragon = monster("Máquina", race: "Machine"), monster("Dragão", race: "Dragon")

    assert_equal [ [ 1, [ machine ] ], [ 2, [ dragon ] ] ], materials("1 Machine monster + 2 Dragon monsters", "Fusion").pieces([ dragon, machine ])
  end

  it "magia nunca é material" do
    spell = Decks::Traits.new(Card.new(name: "Magia", card_type: "Spell", monster_types: []), [])

    refute materials("2 monsters", "Fusion").accepts?(spell)
  end

  it "a montagem lê os materiais de cada carta uma vez só" do
    fusion = monster("Alvo", types: %w[Fusion], text: "\"Gem-Knight Garnet\" + 1 Rock monster")

    assert_same fusion.parts, fusion.parts
    assert_same fusion.parts.choices, fusion.parts.choices
  end

  def choices(text, type, **card) = Decks::Materials.new(monster("Alvo", types: [ type ], text:, **card)).choices.map { |requests| requests.map { |request| [ request.amount, request.text ] } }

  it "o Xyz pede a quantidade do texto, e material igual repetido soma" do
    assert_equal [ [ [ 3, "3 Level 4 monsters" ] ] ], choices("3 Level 4 monsters", "Xyz", level: 4)
    assert_equal [ [ [ 2, "1 Gemini monster" ], [ 1, "magia de Fusão" ] ] ], choices("1 Gemini monster + 1 Gemini monster", "Fusion")
  end

  it "o Sincro aceita cada soma de níveis que dá o dele, e o de dois Reguladores usa dois" do
    three = Decks::Materials.new(monster("Alvo", types: %w[Synchro], text: "1 Tuner + 1 non-Tuner monster", level: 3))

    assert_equal [ [ 1, 2 ], [ 2, 1 ] ], (three.choices.map { |requests| requests.map { |request| request.key.last } })
    assert(choices("2 Tuners + 1 non-Tuner monster", "Synchro", level: 6).all? { |requests| requests.first(requests.size - 1).sum(&:first) == 2 })
  end

  it "sabe qual magia faz a Fusão, e o que ela pede além da magia" do
    fusion = materials("1 Warrior monster + 1 Dragon monster", "Fusion")
    big = materials("5 Warrior monsters", "Fusion")
    hand, grave = [ "using monsters from your hand or field", "by banishing Fusion Materials from your field or your GY" ].map do |how|
      Decks::Traits.new(Card.new(name: "Magia", card_type: "Spell", monster_types: [], text: "Fusion Summon 1 Fusion Monster from your Extra Deck, #{how}."), [])
    end

    assert_equal [ [ true, false ], [ false, true ] ], [ fusion, big ].map { |target| [ hand, grave ].map { |spell| target.fused_by?(spell) } }
    assert_equal [ [ "1 Warrior monster", "1 Dragon monster" ] ], (fusion.without_spell.map { |requests| requests.map(&:text) })
  end

  it "quem pede outro monstro do Extra Deck, ou cinco monstros de uma vez, não tem plano" do
    assert_empty choices("1 Tuner + 4 non-Tuner monsters", "Synchro", level: 10)
    assert_empty choices("1 Synchro Tuner + 1 or more non-Tuner Synchro Monsters", "Synchro", level: 10)
  end

  it "a Fusão invocada por outra carta pede essa carta no lugar da magia de Fusão" do
    assert_equal [ [ [ 1, "\"Mask Change\"" ] ] ], choices("Must be Special Summoned with \"Mask Change\".", "Fusion").map { |requests| requests.last(1) }
  end
end
