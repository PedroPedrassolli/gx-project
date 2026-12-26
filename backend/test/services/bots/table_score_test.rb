require "test_helper"

class Bots::TableScoreTest < ActiveSupport::TestCase
  ATTACK = 0x1
  DEFENSE = 0x4
  HIDDEN = 0x8
  SPELL = 0x2
  TRAP = 0x4
  QUICKPLAY = 0x10002

  def score(lp: [ 8000, 8000 ], team: 0, **cards)
    engine = Object.new
    engine.define_singleton_method(:query_field) { lp.map { |value| { lp: value } } }
    engine.define_singleton_method(:query_table) { |team, location| cards.fetch([ { 4 => :monsters, 2 => :hand, 8 => :spells }[location], team ].join("_").to_sym, []) }
    Bots::TableScore.call(engine, team)
  end

  def gain(**table) = (score(**table) - score).round

  def monster(position, atk: 1000, defense: 500) = { position:, atk:, def: defense }
  def spell(type, position: HIDDEN) = { position:, type: }

  it "o monstro em ataque vale pelo ATK, o em defesa pela DEF e o virado tem valor fixo" do
    assert_equal [ 420, 200, 250 ], ([ ATTACK, DEFENSE, HIDDEN ].map { |position| gain(monsters_0: [ nil, monster(position) ]) })
    assert_equal 0, gain(monsters_0: [ monster(ATTACK, atk: -2) ])
  end

  it "o monstro mais forte pesa mais que a soma dos outros" do
    strong = gain(monsters_0: [ monster(ATTACK, atk: 3000) ])
    weak = gain(monsters_0: [ monster(ATTACK, atk: 1500) ] * 2)

    assert_equal [ 1260, 810 ], [ strong, weak ]
    assert_equal 1380, gain(monsters_0: [ monster(ATTACK, atk: 1000), monster(ATTACK, atk: 3000) ])
  end

  it "armadilha e Magia Rápida baixadas valem mais que na mão; magia normal baixada vale menos" do
    set = [ TRAP, QUICKPLAY, SPELL ].map { |type| gain(spells_0: [ nil, spell(type) ]) }

    assert_equal [ 180, 180, 60, 100, 90 ], [ *set, gain(hand_0: [ spell(TRAP) ]), gain(spells_0: [ spell(SPELL, position: ATTACK) ]) ]
  end

  it "a magia virada do outro vale o mesmo, seja qual for, para não contar o que ele não veria" do
    assert_equal [ -180 ] * 2, ([ TRAP, SPELL ].map { |type| gain(spells_1: [ spell(type) ]) })
    assert_equal(-90, gain(spells_1: [ spell(SPELL, position: ATTACK) ]))
  end

  it "perder PV custa mais quando sobra pouco, e PV acima de 8.000 não conta" do
    assert_equal [ 0, -170, -1020, -1290 ], ([ 9000, 7000, 2000, 1000 ].map { |lp| gain(lp: [ lp, 8000 ]) })
  end

  it "o que é bom para um lado é ruim para o outro" do
    table = { lp: [ 4000, 8000 ], monsters_0: [ monster(ATTACK, atk: 2000) ], hand_1: [ spell(TRAP) ] * 2, monsters_1: [ monster(DEFENSE) ] }

    assert_in_delta 0, score(team: 0, **table) + score(team: 1, **table)
  end
end
