require "test_helper"

class Decks::AutoBuildTest < ActiveSupport::TestCase
  include PoolCards

  WARRIORS = [
    "Chamberlain of the Six Samurai", "X-Saber Anu Piranha", "Armed Ninja", "Command Knight", "Crimson Ninja", "D.D. Assailant", "D.D. Warrior",
    "Dream Clown", "Exiled Force", "Freed the Matchless General", "Hayabusa Knight", "Marauding Captain", "Mystic Swordsman LV2", "Sword Hunter",
    "Tactical Espionage Expert", "Warrior Lady of the Wasteland", "White Ninja", "Future Samurai", "X-Saber Pashuul", "Back to Square One",
    "Banner of Courage", "Creature Swap", "Divine Sword - Phoenix Blade", "Enemy Controller", "Fusion Sword Murasame Blade", "Gaia Power",
    "Lightning Vortex", "Reinforcement of the Army", "Share the Pain", "Shield Crush", "Sogen", "The A. Forces", "The Warrior Returning Alive",
    "Twister", "Bottomless Trap Hole", "Dust Tornado", "Ready for Intercepting", "Trap Hole", "Widespread Ruin"
  ].freeze
  HEROES = { "Elemental HERO Avian" => 2, "Elemental HERO Burstinatrix" => 2, "Elemental HERO Clayman" => 1, "Elemental HERO Sparkman" => 1,
             "Elemental HERO Bubbleman" => 1, "Elemental HERO Flame Wingman" => 1, "Polymerization" => 1 }.freeze
  MACHINA = [ "Commander Covington", *%w[Gearframe Fortress Peacekeeper Soldier Sniper Defender Force].map { |name| "Machina #{name}" } ].freeze
  CRYSTALS = [ "Topaz Tiger", "Sapphire Pegasus", "Amber Mammoth", "Cobalt Eagle", "Amethyst Cat", "Ruby Carbuncle", "Emerald Tortoise" ].map { |name| "Crystal Beast #{name}" }.freeze
  STRONG_MONSTERS = [ "Archfiend Soldier", "Luster Dragon", "Gemini Elf", "Cyber Dragon", "Thunder King Rai-Oh", "Breaker the Magical Warrior" ].freeze
  STRONG = [ *STRONG_MONSTERS, "Mirror Force", "Bottomless Trap Hole", "Smashing Ground" ].freeze

  NEOS = [ "Elemental HERO Neos", "Elemental HERO Neos Alius", "Neo-Spacian Aqua Dolphin", "Neo-Spacian Flare Scarab" ].freeze

  PERFORMAPALS = [ "Monkeyboard", "Skullcrobat Joker", "Pendulum Sorcerer", "Lizardraw", "Guitartle", "Silver Claw", "Gold Fang", "Salutiger", "Whip Snake", "Longphone Bull" ].map { |name| "Performapal #{name}" }.freeze
  PERFORMAGES = [ "Damage Juggler", "Plushfire", "Mirror Conductor", "Trick Clown", "Hat Tricker" ].map { |name| "Performage #{name}" }.freeze

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }

  def starter = WARRIORS.index_with(2)
  def row(name, quantity = 1, section: "main", destiny: false) = { card_id: Card.find_by!(name:).id, section:, quantity:, destiny: }
  def build(*rows) = Decks::AutoBuild.new(user, rows).call
  def names(ids) = Card.where(id: ids).order(:name).pluck(:name)

  def copies(built, section = "main")
    rows = built[:cards].select { |card| card[:section] == section }
    all = Card.where(id: rows.pluck(:card_id)).pluck(:id, :name).to_h
    rows.to_h { |card| [ all.fetch(card[:card_id]), card[:quantity] ] }
  end

  def scale_ends(deck) = Card.where(name: deck.keys).where.not(scale: nil).partition { |card| card.scale < 5 }.map { |cards| cards.sum { |card| deck[card.name] } }

  def errors(built) = Decks::Validator.build(user, built[:cards].map { |card| Decks::Entry.new(**card) }).errors

  it "monta um deck válido só com as cartas do jogador, em volta da escolhida" do
    own(user, starter.merge(HEROES))
    built = build(row("Elemental HERO Sparkman"))

    assert_empty errors(built)
    assert_equal 40, copies(built).values.sum
    assert_empty [ "Elemental HERO Sparkman", "Elemental HERO Avian", "Elemental HERO Burstinatrix", "Elemental HERO Clayman" ] - copies(built).keys
    assert_equal [ false, [], [] ], built.values_at(:weak, :stuck, :missing)
    assert_equal built, build(row("Elemental HERO Sparkman"))
  end

  it "a carta do Extra Deck leva os materiais e a magia de Fusão" do
    own(user, starter.merge(HEROES))
    built = build(row("Elemental HERO Flame Wingman", section: "extra"))

    assert_equal({ "Elemental HERO Flame Wingman" => 1 }, copies(built, "extra"))
    assert_empty [ "Elemental HERO Avian", "Elemental HERO Burstinatrix", "Polymerization" ] - copies(built).keys
    assert_empty built[:stuck]
  end

  it "com uma cópia só da melhor magia de Fusão, completa com outra que também serve" do
    own(user, starter.merge(HEROES, "Vision Fusion" => 1, "Polymerization" => 3))
    deck = copies(build(row("Elemental HERO Flame Wingman", section: "extra")))

    assert_equal [ 1, 1 ], deck.values_at("Vision Fusion", "Polymerization")
  end

  it "o Ritual leva o par, e a Exodia leva as cinco partes" do
    limbs = [ "Left", "Right" ].product([ "Arm", "Leg" ]).map { |side, limb| "#{side} #{limb} of the Forbidden One" }
    own(user, starter.merge("Black Luster Soldier" => 1, "Black Luster Ritual" => 1, "Exodia the Forbidden One" => 1, **limbs.index_with(1)))

    assert_includes copies(build(row("Black Luster Soldier"))), "Black Luster Ritual"
    assert_empty limbs - copies(build(row("Exodia the Forbidden One"))).keys
    assert_empty limbs - copies(build(row(limbs.first))).keys
  end

  it "sem o par, avisa que a carta não entra em campo e qual falta" do
    own(user, starter.merge("Black Luster Soldier" => 1, "Elemental HERO Flame Wingman" => 1))
    add_cards([ "Black Luster Ritual", "Elemental HERO Avian", "Elemental HERO Burstinatrix" ])
    ritual = build(row("Black Luster Soldier"))
    fusion = build(row("Elemental HERO Flame Wingman", section: "extra"))

    assert_equal [ [ "Black Luster Soldier" ], [ "Black Luster Ritual" ] ], [ names(ritual[:stuck]), names(ritual[:missing]) ]
    assert_equal [ [ "Elemental HERO Flame Wingman" ], [ "Elemental HERO Avian", "Elemental HERO Burstinatrix" ] ], [ names(fusion[:stuck]), names(fusion[:missing]) ]
    assert_empty errors(ritual)
  end

  it "monta um deck válido em volta de carta de qualquer tipo" do
    seeds = { "Gearfried the Iron Knight" => "main", "Odd-Eyes Pendulum Dragon" => "main", "Relinquished" => "main", "Junk Warrior" => "extra",
              "Number 39: Utopia" => "extra", "Elemental HERO Flame Wingman" => "extra", "Mirror Force" => "main", "Swords of Revealing Light" => "main" }
    own(user, starter.merge(seeds.keys.index_with(1)))

    seeds.each do |name, section|
      built = build(row(name, section:))

      assert_empty errors(built), name
      assert_equal 1, copies(built, section)[name]
    end
  end

  it "a magia que não puxa tema nenhum segue um deck pronto" do
    own(user, starter.merge("Monster Reborn" => 1))
    built = build(row("Monster Reborn"))

    assert_empty errors(built)
    assert_operator copies(built).sum { |name, quantity| Card.find_by!(name:).card_type == "Monster" ? quantity : 0 }, :>=, 18
  end

  it "a escolhida leva a carta de que nasce e a que a mantém em campo" do
    own(user, starter.merge(STRONG.index_with(3), { "Earthbound Immortal Ccapac Apu" => 3, "Chaos Zone" => 3, "Dark Sanctuary" => 3, "Armed Dragon LV10" => 3, "Armed Dragon LV7" => 3, "Armed Dragon LV5" => 3,
                                                    "Malefic Cyber End Dragon" => 3, "Cyber End Dragon" => 1, "Malefic Rainbow Dragon" => 3, "Rainbow Dragon" => 3 }))
    earthbound, armed, cyber, rainbow = [ "Earthbound Immortal Ccapac Apu", "Armed Dragon LV10", "Malefic Cyber End Dragon", "Malefic Rainbow Dragon" ].map { |name| build(row(name, 3)) }

    assert_equal [ 3, 3, 3 ], [ earthbound, cyber, rainbow ].map { |built| copies(built)["Chaos Zone"] }
    assert_equal [ 3, 3 ], [ copies(armed)["Armed Dragon LV7"], copies(rainbow)["Rainbow Dragon"] ]
    assert_equal({ "Cyber End Dragon" => 1 }, copies(cyber, "extra"))
  end

  it "a escolhida que pede dois monstros do tipo dela leva outros além dela" do
    spellcasters = [ "Dark Magician", "Cosmo Queen", "Dark Magician Girl" ]
    own(user, starter.merge(STRONG.index_with(3), spellcasters.index_with(2), "Sorcerer of Dark Magic" => 2))

    assert_operator copies(build(row("Sorcerer of Dark Magic", 2))).slice(*spellcasters).values.sum, :>=, 4
  end

  it "a escolhida que pede um monstro do Extra Deck em campo leva um que o deck consegue invocar" do
    neos = [ "Reverse of Neos", "Elemental HERO Neos", "Neo-Spacian Aqua Dolphin", "Elemental HERO Aqua Neos" ]
    wing, fist = [ "Follow Wing", "Scrap Fist" ].map { |name| [ name, "Junk Synchron", "Speed Warrior", "Junk Warrior" ] }
    own(user, starter.merge((STRONG + neos + wing + fist).index_with(3)))

    [ neos, wing, fist ].each do |cards|
      built = build(row(cards.first, 3))

      assert_equal [ 3, 3 ], copies(built).values_at(*cards[1, 2])
      assert_equal [ cards.last ], copies(built, "extra").keys
    end
  end

  it "o monstro que se destrói ao lado dos de fora da família só entra no deck dela" do
    burning = %w[Barbar Cagna Calcab Libic Rubic Scarm Graff Cir].map { |name| "#{name}, Malebranche of the Burning Abyss" }
    own(user, starter.merge((STRONG + burning).index_with(3)))

    assert_empty copies(build(row("Archfiend Soldier"))).keys & burning
    assert_operator (copies(build(row("Scarm, Malebranche of the Burning Abyss"))).keys & burning).size, :>=, 6
  end

  it "completa o deck começado sem tirar nada nem perder a marca de Destiny" do
    own(user, starter.merge(HEROES))
    built = build(row("Elemental HERO Avian", 2, destiny: true), row("Command Knight"))
    avian = built[:cards].find { |card| card[:card_id] == Card.find_by!(name: "Elemental HERO Avian").id }

    assert_equal [ 2, true ], avian.values_at(:quantity, :destiny)
    assert_includes copies(built), "Command Knight"
    assert_equal 40, copies(built).values.sum
  end

  it "respeita a banlist" do
    own(user, starter.merge("Pot of Greed" => 3, "Dark Hole" => 3))
    Banlist.find_or_create_by!(name: Catalog::Importer::DEFAULT_BANLIST).tap do |banlist|
      banlist.entries.create!(card: Card.find_by!(name: "Pot of Greed"), status: "forbidden")
      banlist.entries.create!(card: Card.find_by!(name: "Dark Hole"), status: "limited")
    end
    built = copies(build(row("Command Knight")))

    assert_equal [ nil, 1 ], built.values_at("Pot of Greed", "Dark Hole")
    assert_equal 1, copies(build(row("Dark Hole", 3)))["Dark Hole"]
    assert_equal 1, copies(build(row("Pot of Greed", 3)))["Pot of Greed"]
  end

  it "o Sincro e o Xyz só entram quando o deck consegue invocar" do
    own(user, starter.merge("Junk Synchron" => 3, "Speed Warrior" => 3, "Junk Warrior" => 1, "Shooting Quasar Dragon" => 1,
                            "Gagaga Magician" => 3, "Number 39: Utopia" => 1, "Number 6: Chronomaly Atlandis" => 1))
    synchro = copies(build(row("Junk Synchron", 3)), "extra")
    xyz = copies(build(row("Gagaga Magician", 3)), "extra")

    assert_equal [ 1, nil ], synchro.values_at("Junk Warrior", "Shooting Quasar Dragon")
    assert_equal [ 1, nil ], xyz.values_at("Number 39: Utopia", "Number 6: Chronomaly Atlandis")
  end

  it "segue o arquétipo da escolhida em vez de juntar as cartas mais fortes da coleção" do
    own(user, starter.merge(CRYSTALS.index_with(3), STRONG.index_with(3)))
    built = copies(build(row("Crystal Beast Topaz Tiger", 3)))

    assert_operator built.values_at(*CRYSTALS).compact.sum, :>=, 18
    assert_operator built.values_at(*STRONG_MONSTERS).compact.sum, :<=, 6
    assert_equal 3, built["Mirror Force"]
  end

  it "a magia que só serve para um HERO monta um deck de HERO" do
    own(user, starter.merge(STRONG.index_with(3), HEROES.transform_values { 3 }, "Spark Blaster" => 3))
    deck = copies(build(row("Spark Blaster", 3)))

    assert_equal 15, deck.keys.grep(/\AElemental HERO/).sum { |name| deck[name] }
  end

  it "magia de Campo que a escolhida não exige entra com duas cópias, porque só uma fica em campo" do
    gravekeepers = PoolCards.pool.keys.grep(/\AGravekeeper's (?!Shaman|Visionary)/)
    own(user, starter.merge((STRONG + gravekeepers + [ "Necrovalley" ]).index_with(3)))

    assert_equal 2, copies(build(row("Gravekeeper's Spy", 3)))["Necrovalley"]
  end

  it "das cartas do arquétipo, prefere as centrais dele" do
    center = Decks::Archetypes.center([], [ 0x33 ])
    blackwings = PoolCards.pool.keys.grep(/\ABlackwing - /) | center.to_a
    own(user, starter.merge((STRONG + blackwings).index_with(3)))
    deck = copies(build(row("Blackwing - Bora the Spear", 3)))

    assert_equal 3, deck["Black Whirlwind"]
    assert_operator deck.slice(*center).values.sum, :>=, 20
  end

  it "entre as armadilhas que servem em qualquer deck, leva as que mais vencem nos duelos medidos" do
    traps = [ "Mirror Force", "Drowning Mirror Force", "Dimensional Prison", "Bottomless Trap Hole", "Widespread Ruin" ]
    own(user, starter.merge(CRYSTALS.index_with(3), traps.index_with(3)))
    built = copies(build(row("Crystal Beast Topaz Tiger", 3)))

    assert_equal 3, built["Drowning Mirror Force"]
    assert_operator built["Drowning Mirror Force"], :>, built["Widespread Ruin"].to_i
  end

  it "entre os monstros que servem em qualquer deck, leva os que mais vencem em coleção de todo tamanho" do
    learned = [ "Learning Elf", "Strong Wind Dragon", "Banisher of the Radiance", "Tasuke Knight" ]
    own(user, starter.merge([ "Kuriboh", "Luster Dragon", "La Jinn the Mystical Genie of the Lamp", *learned ].index_with(3)))
    built = copies(build(row("Kuriboh")))

    assert_equal [ 3, 3, 3, 3, nil ], built.values_at(*learned, "La Jinn the Mystical Genie of the Lamp")
  end

  it "com magia e armadilha fracas na coleção, põe mais monstros no lugar delas" do
    own(user, CRYSTALS.index_with(3).merge(MACHINA.index_with(3), [ "Umi", "Book of Secret Arts", "Castle Walls", "Reinforcements", "Two-Pronged Attack", "Goblin Out of the Frying Pan" ].index_with(3)))
    built = copies(build(row("Machina Gearframe", 3)))

    assert_operator built.values_at(*MACHINA, *CRYSTALS).compact.sum, :>, 26
  end

  it "a mesma coleção dá um deck para cada carta escolhida" do
    own(user, starter.merge(CRYSTALS.index_with(3), MACHINA.index_with(3), "Mirror Force" => 3, "Smashing Ground" => 3))
    crystal, machina = [ "Crystal Beast Topaz Tiger", "Machina Gearframe" ].map { |name| copies(build(row(name, 3))) }

    [ [ crystal, CRYSTALS, MACHINA ], [ machina, MACHINA, CRYSTALS ] ].each do |built, family, others|
      assert_operator built.values_at(*family).compact.sum, :>=, 15
      assert_operator built.values_at(*others).compact.sum, :<=, 6
    end
  end

  it "no deck começado, segue o plano das cartas que já estão nele" do
    own(user, starter.merge(CRYSTALS.index_with(3), MACHINA.index_with(3), STRONG.index_with(3)))
    built = copies(build(row("Machina Gearframe", 3), row("Machina Fortress", 3), row("Crystal Beast Topaz Tiger"), row("Mirror Force", 3)))

    assert_operator built.values_at(*MACHINA).compact.sum, :>=, 15
    assert_operator built.values_at(*CRYSTALS - [ "Crystal Beast Topaz Tiger" ]).compact.sum, :<=, 1
    assert_operator built.values_at(*STRONG_MONSTERS - [ "Cyber Dragon" ]).compact.sum, :<=, 3
  end

  it "deck começado só com cartas que servem em qualquer deck não vira o plano de quem cita uma delas" do
    spells = [ "Dark Hole", "Monster Reborn", "Mirror Force", "Swords of Revealing Light" ]
    citing = [ "Traptrix Atrax", "Traptrix Myrmeleo", "Traptrix Nepenthes", "Holding Legs", "Weather Report" ]
    own(user, starter.merge(spells.index_with(1), citing.index_with(3), STRONG.index_with(3)))
    built = copies(build(*spells.map { |name| row(name) }))

    assert_operator built.values_at(*STRONG_MONSTERS).compact.sum, :>=, 14
    assert_empty built.keys & citing
  end

  it "uma magia que pede um tipo de monstro leva o bastante para ela, e não um deck só dele" do
    water = [ "Gagagigo", "Giga Gagagigo", "7 Colored Fish", "Bitelon", "Graydle Cobra", "Familiar-Possessed - Eria", "Aqua Spirit" ]
    own(user, starter.merge("Moray of Greed" => 1, **water.index_with(3), **STRONG.index_with(3)))
    built = copies(build(row("Moray of Greed"), row("Mirror Force"), row("Smashing Ground")))

    assert_includes 8..14, built.values_at(*water).compact.sum
    assert_operator built.values_at(*STRONG_MONSTERS).compact.sum, :>=, 8
  end

  it "leva as cartas que precisam da escolhida, mesmo sem família na engine" do
    wights = [ "King of the Skull Servants", "Wightmare", "The Lady in Wight", "Wightprince", "Wightprincess" ]
    own(user, starter.merge("Skull Servant" => 3, **wights.index_with(3), **STRONG.index_with(3)))

    assert_empty wights - copies(build(row("Skull Servant", 3))).keys
  end

  it "a magia que cita a escolhida entra, e o monstro que só entra em campo por uma carta de fora do plano não" do
    magic = [ "Dark Magic Curtain", "Thousand Knives", "Skilled Dark Magician" ]
    own(user, starter.merge("Dark Magician" => 3, "Toon Dark Magician Girl" => 3, "Toon World" => 3, "Magician of Black Chaos" => 1, **magic.index_with(3), **STRONG.index_with(3)))
    built = copies(build(row("Dark Magician", 3)))

    assert_equal [ 3, 3, 3 ], built.values_at(*magic)
    assert_equal [ nil, nil ], built.values_at("Toon Dark Magician Girl", "Toon World")
  end

  it "a magia de Ritual não entra sem monstro de Ritual, e entra junto com ele" do
    gishki = [ "Mollusk", "Chain", "Avance", "Beast", "Marker", "Diviner", "Noellia", "Ariel" ].map { |name| "Gishki #{name}" }
    own(user, starter.merge(gishki.index_with(3), "Gishki Aquamirror" => 3, "Gishki Photomirror" => 3))
    without = copies(build(row("Gishki Mollusk", 3)))
    own(user, "Evigishki Mind Augus" => 3, "Evigishki Gustkraken" => 3)
    built = copies(build(row("Evigishki Mind Augus", 3)))

    assert_empty without.keys & [ "Gishki Aquamirror", "Gishki Photomirror" ]
    assert_equal 3, built["Gishki Aquamirror"]
  end

  it "a Polymerization não entra quando o Extra Deck não tem Fusão para ela" do
    fluffal = %w[Leo Dog Penguin Bear Sheep Mouse Octopus Owl].map { |name| "Fluffal #{name}" }
    own(user, starter.merge(fluffal.index_with(3), "Polymerization" => 3, "Frightfur Kraken" => 1))
    built = build(row("Fluffal Leo", 3))

    assert_empty copies(built, "extra")
    assert_nil copies(built)["Polymerization"]
  end

  it "a magia que só funciona com uma carta não entra sem ela" do
    own(user, starter.merge(NEOS.index_with(3), "Elemental HERO Heat" => 3, "Bubble Shuffle" => 3, "Bubble Illusion" => 3, "Bubble Blaster" => 2, "Neo Space Pathfinder" => 3))
    built = [ build(row("Elemental HERO Neos")), build(row("Elemental HERO Neos"), row("Elemental HERO Neos Alius"), row("Elemental HERO Heat")) ].map { |deck| copies(deck) }

    built.each { |deck| assert_empty deck.keys & [ "Bubble Shuffle", "Bubble Illusion", "Bubble Blaster", "Neo Space Pathfinder" ] }
  end

  it "a magia que cita carta de fora do deck não entra, mesmo quando faz alguma coisa sozinha" do
    own(user, starter.merge("Kuriboh" => 3, "Dark Sanctuary" => 3, "Pacifis, the Phantasm City" => 3))

    assert_empty copies(build(row("Kuriboh"))).keys & [ "Dark Sanctuary", "Pacifis, the Phantasm City" ]
  end

  it "a magia de outra família não entra, mesmo com um monstro forte dela no deck" do
    own(user, starter.merge(CRYSTALS.index_with(3), "B.E.S. Big Core MK-3" => 3, "B.E.F. Zelos" => 3))
    built = copies(build(row("Crystal Beast Topaz Tiger", 3)))

    assert_equal [ 3, nil ], built.values_at("B.E.S. Big Core MK-3", "B.E.F. Zelos")
  end

  it "e pode entrar quando o deck é daquela carta" do
    bubble = [ "Elemental HERO Bubbleman", "Bubble Shuffle", "Bubble Blaster" ]
    own(user, starter.merge(NEOS.index_with(3), bubble.index_with(3)))

    assert_equal [ 3, 3 ], copies(build(row("Elemental HERO Bubbleman"))).values_at("Elemental HERO Bubbleman", "Bubble Shuffle")
  end

  it "completa com as cópias que faltam da carta que dá o plano" do
    own(user, starter.merge(NEOS.index_with(3), "Elemental HERO Heat" => 3))
    started = [ row("Elemental HERO Neos"), row("Neo-Spacian Aqua Dolphin"), row("Neo-Spacian Flare Scarab") ]

    assert_equal [ 3, 3 ], [ build(row("Elemental HERO Neos")), build(*started) ].map { |deck| copies(deck)["Elemental HERO Neos"] }
  end

  it "o Neos leva os Neo-Spacians e as Fusões de contato, sem precisar de Polymerization" do
    contact = [ "Elemental HERO Aqua Neos", "Elemental HERO Flare Neos" ]
    own(user, starter.merge(NEOS.index_with(3), contact.index_with(1), "Elemental HERO Divine Neos" => 1))
    built = build(row("Elemental HERO Neos"))

    assert_empty contact - copies(built, "extra").keys
    assert_empty [ "Neo-Spacian Aqua Dolphin", "Neo-Spacian Flare Scarab" ] - copies(built).keys
    refute_includes copies(built, "extra"), "Elemental HERO Divine Neos"
  end

  it "o material fraco entra com as cópias de que a Fusão precisa, e o resto fica com os monstros fortes da família" do
    spacians = [ "Neo-Spacian Aqua Dolphin", "Neo-Spacian Glow Moss" ]
    heroes = [ "Elemental HERO Stratos", "Elemental HERO Wildheart", "Elemental HERO Sparkman", "Elemental HERO Prisma" ]
    own(user, starter.merge([ *NEOS, *spacians, *heroes ].index_with(3), [ "Elemental HERO Aqua Neos", "Elemental HERO Glow Neos" ].index_with(1)))
    built = copies(build(row("Elemental HERO Neos")))

    assert(spacians.all? { |name| built.fetch(name).between?(1, 2) })
    assert_operator built.values_at(*heroes).compact.sum, :>=, 8
  end

  it "o Pêndulo leva as duas escalas e monstros que cabem entre elas" do
    magicians = [ "Stargazer Magician", "Timegazer Magician", "Oafdragon Magician", "Dragonpulse Magician", "Dragonpit Magician", "Xiangke Magician", "Xiangsheng Magician" ]
    own(user, starter.merge(magicians.index_with(3), "Odd-Eyes Pendulum Dragon" => 3))
    low, high = scale_ends(copies(build(row("Stargazer Magician", 3))))

    assert_operator low, :>=, 6
    assert_operator high, :>=, 6
  end

  it "Camarartista com Camaramágico vira um deck só, com as duas famílias, as buscas e as duas pontas da escala" do
    own(user, starter.merge(PERFORMAPALS.index_with(3), PERFORMAGES.index_with(3), STRONG.index_with(3), "Trick Box" => 3, "Empowerment" => 3))
    built = build(row("Performapal Skullcrobat Joker", 2), row("Performage Damage Juggler", 2))
    deck = copies(built)
    monsters = Card.where(name: deck.keys, card_type: "Monster").pluck(:name)

    assert_empty errors(built)
    assert_equal 3, deck["Performapal Monkeyboard"]
    assert_operator deck.values_at(*PERFORMAPALS).compact.sum, :>=, 12
    assert_operator deck.values_at(*PERFORMAGES).compact.sum, :>=, 7
    assert(scale_ends(deck).all? { |amount| amount >= 7 })
    assert_operator deck.values_at(*monsters).sum, :>=, 28
    assert_empty [ "Trick Box", "Empowerment" ] & deck.keys
  end

  it "a escolhida de família de Pêndulo que não tem escala também leva as duas pontas" do
    own(user, starter.merge(PERFORMAPALS.index_with(3), STRONG.index_with(3)))

    assert(scale_ends(copies(build(row("Performapal Salutiger", 3)))).all? { |amount| amount >= 6 })
  end

  it "o monstro fraco que só chama outra cópia dele não entra sozinho" do
    own(user, starter.merge("Oxygeddon" => 3, "Hydrogeddon" => 3))
    many = copies(build(row("Oxygeddon")))
    user.collection_cards.find_by!(card: Card.find_by!(name: "Hydrogeddon")).update!(quantity: 1)

    assert_equal [ 3, nil ], [ many, copies(build(row("Oxygeddon"))) ].map { |deck| deck["Hydrogeddon"] }
  end

  it "carta de era mais nova entra quando ajuda" do
    own(user, starter.merge("Gagaga Samurai" => 1, "Heroic Challenger - Assault Halberd" => 3))
    built = build(row("Command Knight"))

    assert_equal [ 3, 1 ], [ copies(built)["Heroic Challenger - Assault Halberd"], copies(built, "extra")["Gagaga Samurai"] ]
  end

  it "a carta que impede a escolhida de entrar em campo fica de fora" do
    own(user, starter.merge("Number 39: Utopia" => 1, "Numeral Hunter" => 3, "Gagaga Magician" => 3))

    assert_nil copies(build(row("Number 39: Utopia", section: "extra")))["Numeral Hunter"]
  end

  it "a magia só entra quando tem o que fazer no deck" do
    own(user, starter.merge(MACHINA.index_with(3), "Trade-In" => 3, "Terraforming" => 3, "Fissure" => 3, "Mirror Force" => 3))
    built = copies(build(row("Machina Gearframe", 3)))

    assert_equal [ nil, nil, 3, 3 ], built.values_at("Trade-In", "Terraforming", "Fissure", "Mirror Force")
  end

  it "o tema forte leva a magia de Fusão dele quando tem os materiais" do
    shaddolls = %w[Beast Dragon Falco Hedgehog Hound Squamata].map { |name| "Shaddoll #{name}" }
    own(user, starter.merge(shaddolls.index_with(3), "El Shaddoll Winda" => 1, "Shaddoll Fusion" => 2, "Gem-Knight Fusion" => 2))
    built = build(row("Shaddoll Beast", 3))

    assert_equal [ 2, nil ], copies(built).values_at("Shaddoll Fusion", "Gem-Knight Fusion")
    assert_includes copies(built, "extra"), "El Shaddoll Winda"
  end

  it "leva mais monstros grandes quando o deck os invoca sem tributo" do
    kozmo = [ "Kozmo Farmgirl", "Kozmo Goodwitch", "Kozmo Sliprider", "Kozmo Forerunner", "Kozmo Dark Destroyer", "Kozmo Strawman", "Kozmo Soartroopers", "Kozmo Tincan" ]
    own(user, starter.merge(kozmo.index_with(3)))
    big = copies(build(row("Kozmo Farmgirl", 3))).sum { |name, quantity| name.start_with?("Kozmo") && Card.find_by!(name:).level > 4 ? quantity : 0 }

    assert_operator big, :>=, 6
  end

  it "com poucas cartas, entrega o que dá e avisa quando o deck fica fraco" do
    own(user, { "Skull Servant" => 3, "Kuriboh" => 2, "Petit Moth" => 3, "Larvae Moth" => 1, "Umi" => 1 })
    built = build(row("Skull Servant", 3))

    assert_equal 9, copies(built).values.sum
    assert built[:weak]
    assert_equal 0, built[:matching]
  end

  it "quem começa no DM monta em volta das cartas do DM" do
    yugi = YAML.safe_load_file("db/seeds/jogo/decks_iniciais.yml").find { |deck| deck["era"] == "dm" }
    dm = { "Dark Magician" => [ "Dark Magician Girl", "Skilled Dark Magician", "Dark Magic Attack", "Thousand Knives" ],
           "Harpie Lady" => [ "Harpie Lady 1", "Harpie Lady Sisters", "Harpies' Hunting Ground", "Elegant Egotist" ],
           "Toon Summoned Skull" => [ "Toon World", "Toon Dark Magician Girl", "Toon Gemini Elf", "Toon Table of Contents" ],
           "Gravekeeper's Spy" => [ "Gravekeeper's Spear Soldier", "Gravekeeper's Assailant", "Gravekeeper's Chief", "Necrovalley" ] }
    own(user, yugi["principal"].to_h { |card| card.values_at("nome", "quantidade") }.merge(dm.to_a.flatten.index_with(3)))
    Card.where(name: YAML.safe_load_file("db/seeds/jogo/cartas_do_dm.yml")).update_all(era: "dm")

    dm.each { |seed, family| assert_operator copies(build(row(seed))).values_at(*family).compact.sum, :>=, 8, seed }
  end

  it "só monta em volta de carta que o jogador tem" do
    own(user, "Kuriboh" => 1)
    add_cards([ "Sangan" ])

    assert_equal "Escolha cartas que você tem.", assert_raises(Decks::AutoBuild::Refused) { build(row("Sangan")) }.message
    assert_equal "Escolha uma carta para montar o deck em volta dela.", assert_raises(Decks::AutoBuild::Refused) { build }.message
  end
end
