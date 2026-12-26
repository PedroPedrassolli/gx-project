require "test_helper"

class Decks::TraitsTest < ActiveSupport::TestCase
  include PoolCards

  def traits(name)
    add_cards([ name ])
    Decks::Traits.of([ Card.find_by!(name:) ]).sole
  end

  it "lê as famílias da engine e os nomes que o texto cita, sem contar o próprio nome nem ficha" do
    assert traits("Elemental HERO Sparkman").families.intersect?(traits("Elemental HERO Clayman").families)
    assert_equal [ "Polymerization" ], traits("Fusion Sage").quoted
    assert_empty traits("Scapegoat").quoted
    assert_empty traits("Axe of Despair").quoted
  end

  it "entende que raça e atributo a carta ajuda, sem contar os que ela atrapalha nem a lista que serve para quase tudo" do
    assert_equal [ "Spellcaster", "Fiend" ].sort, traits("Yami").races.sort
    assert_equal [ "LIGHT" ], traits("Luminous Spark").attributes
    assert_empty traits("Elemental Burst").attributes
    assert traits("Sogen").wants?(traits("Gearfried the Iron Knight"))
    refute traits("Sogen").wants?(traits("Reinforcement of the Army"))
  end

  it "na montagem automática, DM e GX contam como a mesma época" do
    dm, gx, synchro = %w[dm gx 5ds].map { |era| Decks::Traits.new(Card.new(name: "Carta", era:, card_type: "Spell", monster_types: []), []).era }

    assert_equal [ gx, gx + 1 ], [ dm, synchro ]
  end

  it "separa o Extra Deck e os materiais que ele cita" do
    flame = traits("Elemental HERO Flame Wingman")

    assert_equal [ "extra", "main" ], [ flame.section, traits("Polymerization").section ]
    assert_equal [ "Elemental HERO Avian", "Elemental HERO Burstinatrix" ], flame.needed
    assert flame.needs_fusion_spell?
    assert traits("Polymerization").fusion_spell?
    refute traits("Elemental HERO Neos").needs_fusion_spell?
  end

  it "a magia de Fusão só serve para a Fusão que ela descreve" do
    flame = traits("Elemental HERO Flame Wingman")

    assert_equal [ true, true, false ], [ "Polymerization", "Vision Fusion", "Gem-Knight Fusion" ].map { |name| traits(name).fuses?(flame) }
    refute traits("Dark Calling").fusion_spell?
  end

  it "a Fusão de contato e a que uma carta invoca não usam magia de Fusão" do
    koga = traits("Masked HERO Koga")

    assert_equal [ false, "Mask Change" ], [ koga.needs_fusion_spell?, koga.summoned_by ]
    assert_equal [ false, false ], [ "Gladiator Beast Essedarii", "Gladiator Beast Gyzarus" ].map { |name| traits(name).needs_fusion_spell? }
  end

  it "junta o monstro de Ritual com a magia dele" do
    soldier, ritual = traits("Black Luster Soldier"), traits("Black Luster Ritual")

    assert soldier.partner?(ritual)
    assert ritual.partner?(soldier)
    refute ritual.partner?(traits("Relinquished"))
    assert traits("Earth Chant").partner?(soldier)
    refute traits("Earth Chant").partner?(traits("Relinquished"))
  end

  it "sabe quem ela ajuda a invocar e se busca no deck" do
    army, trade = traits("Reinforcement of the Army"), traits("Trade-In")

    assert_equal [ true, false ], [ "Gearfried the Iron Knight", "Dark Magician" ].map { |name| army.wants?(traits(name)) }
    assert_equal [ true, false ], [ "Dark Magician Girl", "Blue-Eyes White Dragon" ].map { |name| !trade.wants?(traits(name)) }
    assert_equal [ true, false ], [ army, trade ].map(&:from_deck)
    assert traits("Kozmo Farmgirl").summons?(traits("Kozmo Sliprider"))
    refute traits("Kozmo Farmgirl").summons?(traits("Dark Magician"))
  end

  it "a carta que não pede nada não combina com todo mundo, e a ficha não conta como pedido" do
    refute traits("Ancient Elf").wants?(traits("Dark Magician"))
    refute traits("Scapegoat").wants?(traits("Key Mouse"))
  end

  it "separa a mesma família da família parente, e sabe quem cita quem" do
    neos, burst, disk = traits("Elemental HERO Neos Alius"), traits("Elemental HERO Burstinatrix"), traits("Destiny HERO - Disk Commander")

    assert_equal [ true, false ], [ burst, disk ].map { |other| neos.codes.intersect?(other.codes) }
    assert_equal [ true, true ], [ burst, disk ].map { |other| neos.families.intersect?(other.families) }
    assert traits("Black Whirlwind").cites?(traits("Blackwing - Gale the Whirlwind"))
    assert traits("Blackwing - Gale the Whirlwind").cites?(traits("Black Whirlwind"))
  end

  it "a escala baixa combina com a alta" do
    low, high = traits("Stargazer Magician"), traits("Timegazer Magician")

    assert low.other_scale?(high)
    refute low.other_scale?(low)
  end

  it "sabe quais cartas ela busca no deck, no texto dela ou no da escala" do
    monkey, joker, sorcerer = [ "Performapal Monkeyboard", "Performapal Skullcrobat Joker", "Performapal Pendulum Sorcerer" ].map { |name| traits(name) }

    assert_equal([ true, false ], [ joker, traits("Stargazer Magician") ].map { |other| monkey.finds?(other) })
    assert_equal([ true, true, false ], [ monkey, traits("Stargazer Magician"), traits("Performage Plushfire") ].map { |other| joker.finds?(other) })
    refute joker.finds?(joker)
    refute sorcerer.finds?(joker)
  end

  it "busca que depende de uma batalha, de destruir cartas ou de armadilha chega tarde demais para contar" do
    [ "Performapal Whip Snake", "Performapal Parrotrio", "D/D/D Human Resources" ].each { |name| assert_empty traits(name).searches, name }
  end

  it "a palavra que só existe no nome japonês não junta famílias" do
    savant, wizard = traits("D/D Savant Kepler"), traits("Endymion, the Master Magician")

    refute savant.families.intersect?(wizard.families)
    assert savant.codes.intersect?(traits("D/D Proud Ogre").codes)
  end

  it "sabe qual carta impede a outra de entrar em campo" do
    hunter, kristya = traits("Numeral Hunter"), traits("Archlord Kristya")

    assert_equal([ true, false, false ], [ "Number 39: Utopia", "Junk Warrior", "Dark Magician" ].map { |name| hunter.forbids?(traits(name)) })
    assert_equal([ true, false ], [ "Junk Warrior", "Dark Magician" ].map { |name| kristya.forbids?(traits(name)) })
    refute traits("Thunder Sea Horse").forbids?(traits("Junk Warrior"))
  end

  it "sabe quais cartas vencem o duelo juntas" do
    exodia = traits("Exodia the Forbidden One")

    assert exodia.wins_with?(traits("Left Arm of the Forbidden One"))
    refute exodia.wins_with?(traits("Sangan"))
    refute traits("Final Countdown").wins_with?(exodia)
  end

  it "só o monstro que não pode ser invocado normalmente depende de todas as cartas que cita" do
    metalzoa, zoa, metalmorph = traits("Metalzoa"), traits("Zoa"), traits("Metalmorph")

    assert metalzoa.missing?([ metalmorph ])
    refute metalzoa.missing?([ metalmorph, zoa ])
    refute traits("Mystic Swordsman LV2").missing?([])
    assert_empty traits("Mystic Swordsman LV2").needed
  end

  it "conhece os nomes que a carta também usa, e os antigos com Hero minúsculo" do
    alius, neos = traits("Elemental HERO Neos Alius"), traits("Elemental HERO Neos")

    assert alius.titled?("Elemental HERO Neos")
    assert traits("Bubble Illusion").names?(traits("Elemental HERO Bubbleman"))
    assert_equal([ true, true, false ], [ "Neos", "elemental hero neos", "Ne" ].map { |name| neos.in_family?(name) })
  end

  it "entende o nome no plural como a mesma carta" do
    assert traits("Des Croaking").names?(traits("Des Frog"))
    assert traits("Photon Generator Unit").names?(traits("Cyber Dragon"))
  end

  it "palavra que aparece em muitos nomes sem ser arquétipo não faz família" do
    refute traits("Cross Counter").codes.intersect?(traits("Counter Cleaner").codes)
    assert_empty traits("Instant Fusion").codes
  end

  it "sabe qual monstro se destrói ao lado de quem não é da família dele" do
    rubic, scarm, soldier, hole = [ "Rubic, Malebranche of the Burning Abyss", "Scarm, Malebranche of the Burning Abyss", "Archfiend Soldier", "Dark Hole" ].map { |name| traits(name) }

    assert_equal [ false, true, false ], [ scarm, soldier, hole ].map { |other| rubic.dies_beside?(other) }
    refute soldier.dies_beside?(rubic)
  end

  it "sabe quem luta bem sozinho, e o monstro de tributo precisa de mais ataque" do
    assert_equal([ true, true, false, false ], [ "Gemini Elf", "Summoned Skull", "Kuriboh", "Dark Magician Girl" ].map { |name| traits(name).fighter? })
  end

  it "sabe qual carta trava as invocações dos dois lados" do
    assert_equal([ true, true, false ], [ "Archlord Kristya", "Call of the Grave", "Gemini Elf" ].map { |name| traits(name).burden? })
  end
end
