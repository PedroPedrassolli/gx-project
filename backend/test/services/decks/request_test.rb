require "test_helper"

class Decks::RequestTest < ActiveSupport::TestCase
  def traits(name, type: "Monster", types: %w[Effect], codes: [], **card)
    Decks::Traits.new(Card.new(name:, card_type: type, monster_types: type == "Monster" ? types : [], **card), codes)
  end

  def met(text, *cards) = cards.select { |card| Decks::Request.new(text).met_by?(card) }.map(&:name)

  it "sozinho, o nome pede aquela carta; com monstro ou carta depois, pede a família" do
    bubbleman, neos, shuffle = traits("Elemental HERO Bubbleman", codes: [ 0x3008 ]), traits("Elemental HERO Neos", codes: [ 0x3008 ]), traits("Bubble Shuffle", type: "Spell")

    assert_equal [ "Elemental HERO Bubbleman" ], met("face-up \"Elemental HERO Bubbleman\"", bubbleman, neos, shuffle)
    assert_equal [ "Elemental HERO Bubbleman", "Elemental HERO Neos" ], met("1 \"Elemental HERO\" monster", bubbleman, neos, shuffle)
    assert_empty met("\"Elemental HERO\"", bubbleman, neos)
  end

  it "o nome antigo com Hero minúsculo e o nome que a carta também usa valem" do
    alius = traits("Elemental HERO Neos Alius", text: "This card's name becomes \"Elemental HERO Neos\" while on the field.")

    assert_equal [ "Elemental HERO Neos Alius" ], met("\"Elemental Hero Neos\"", alius, traits("Elemental HERO Avian"))
  end

  it "confere tipo, nível, raça, atributo e força" do
    small = traits("Pequeno", types: %w[Tuner Effect], race: "Dragon", card_attribute: "WIND", level: 3, attack: 1400)
    big = traits("Grande", types: %w[Normal], race: "Dragon", card_attribute: "FIRE", level: 7, attack: 2400)

    { "1 Dragon Tuner" => "Pequeno", "2 Normal Monsters" => "Grande", "1 non-Tuner Dragon monster" => "Grande", "1 Level 4 or lower monster" => "Pequeno",
      "1 WIND monster with 1500 or less ATK" => "Pequeno", "1 Dragon monster with 2400 or more ATK" => "Grande" }.each do |text, name|
      assert_equal [ name ], met(text, small, big), text
    end
  end

  it "magia e armadilha se separam pelo tipo e pela propriedade" do
    umi, equip, trap = traits("Umi", type: "Spell", property: "Field"), traits("Espada", type: "Spell", property: "Equip"), traits("Buraco", type: "Trap", property: "Normal")

    assert_equal [ "Umi" ], met("1 Field Spell", umi, equip, trap)
    assert_equal [ "Buraco" ], met("1 Normal Trap", umi, equip, trap)
  end

  it "guarda a quantidade, e sabe quando pede monstro do Extra Deck" do
    assert_equal [ 1, 2, 5 ], [ "Dragon monster", "2 Dragon monsters", "9 Dragon monsters" ].map { |text| Decks::Request.new(text).amount }
    assert_equal [ true, false ], [ "1 Spellcaster-Type Synchro Monster", "1 Tuner" ].map { |text| Decks::Request.new(text).extra? }
  end

  it "o mesmo pedido com outro nível não lê o texto de novo nem muda o original" do
    request = Decks::Request.new("2 Dragon monsters")
    Decks::CardFilter.expects(:new).never
    level_four = request.at(4)

    assert_equal [ 1, 2 ], [ level_four.amount, request.amount ]
    assert_equal [ [ "2 Dragon monsters", 4 ], [ "2 Dragon monsters", nil ] ], [ level_four.key, request.key ]
  end
end
