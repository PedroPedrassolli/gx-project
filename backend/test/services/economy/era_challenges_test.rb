require "test_helper"

class Economy::EraChallengesTest < ActiveSupport::TestCase
  LIST = Economy::EraChallenges::LIST

  def card(era, type: "Monster", kinds: [ "Effect" ]) = Card.new(card_type: type, era:, monster_types: kinds)

  def done(counts: {}, main: [ card("gx") ] * 40, extra: [ card("gx") ], character: "yugi", turns: 8, won: true)
    era_win = Economy::EraWin.new(eras: (main + extra).map(&:era).tally, rival: character, turns:)
    duel = Economy::Challenges::Facts.new(won:, counts:, main:, extra:, era_win:, turns:)
    Economy::Challenges.completed(duel, LIST)
  end

  it "são 12, numerados depois dos do jogo, e o nome sai pelo número" do
    assert_equal (201..212).to_a, LIST.pluck(:number)
    assert_equal 12, LIST.pluck(:label).uniq.size
    assert_equal "Vencer Leo Akaba", Economy::Challenges.label(212)
    assert_empty done
  end

  it "conta o que saiu do Extra Deck, mesmo perdendo, menos o de fazer as três Invocações" do
    assert_equal [ 201 ], done(counts: { "synchro_summons" => 4 }, won: false)
    assert_equal [ 202, 203 ], done(counts: { "xyz_summons" => 4, "extra_summons" => 8 })
    all = { "fusion_summons" => 1, "synchro_summons" => 1, "xyz_summons" => 1 }
    assert_equal [ 204 ], done(counts: all)
    assert_empty done(counts: all, won: false)
    assert_empty done(counts: all.except("fusion_summons"))
  end

  it "deck velho contra cada época, sem Extra, só de Pêndulo e os rivais certos" do
    pendulum = card("arcv", kinds: %w[Pendulum Effect])

    assert_equal [ [ 205 ], [ 206 ], [ 207 ] ], %w[trudge bronk yuya].map { |character| done(character:) }
    assert_empty done(character: "yuya", main: [ card("5ds") ])
    assert_equal [ 207, 210 ], done(character: "yuya", extra: [])
    assert_equal [ 208, 211 ], done(main: [ pendulum ], turns: 3)
    assert_equal [ 211 ], done(main: [ pendulum, card("arcv", type: "Spell", kinds: []) ], turns: 4)
    assert_empty done(main: [ pendulum, card("arcv") ], turns: 4)
    assert_equal [ 212 ], done(character: "leo_akaba", main: [ card("arcv") ])
    assert_empty done(main: [ card("gx", type: "Spell") ])
    assert_equal [ 209 ], done(main: Card::ERAS.flat_map { |era| [ card(era) ] * 10 })
    assert_equal [ 209 ], done(main: { "dm" => 6, "gx" => 4, "5ds" => 10, "zexal" => 10, "arcv" => 10 }.flat_map { |era, count| [ card(era) ] * count }, extra: [])
  end
end
