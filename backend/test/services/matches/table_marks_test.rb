require "test_helper"

class Matches::TableMarksTest < ActiveSupport::TestCase
  CHANGE_OF_HEART = 4_031_928
  SNATCH_STEAL = 45_986_603
  MZONE = Duel::Query::MONSTERS
  GRAVE = Duel::Query::GRAVE

  def place(controller, location, sequence) = { controller:, location:, sequence: }
  def link(number, code) = { type: "chain", code:, link: number, **place(0, 8, number) }
  def move(from, to) = { type: "move", from:, to: }
  def marks(*events, chain: [], hints: []) = Matches::TableMarks.new(chain, hints).follow(events)

  it "cada elo sai da corrente quando resolve, e o fim da corrente leva o resto" do
    chain = marks(link(1, 10), link(2, 20)).chain
    solved = marks({ type: "chain_solved", link: 2 }, chain:).chain

    assert_equal [ 10 ], solved.pluck(:code)
    assert_empty marks({ type: "chain_end" }, chain: solved).chain
  end

  it "o alvo e a anulação ficam só no elo deles" do
    chain = marks(link(1, 10), link(2, 20), { type: "target", cards: [ { **place(1, MZONE, 3), code: 5 } ] }, { type: "chain_negated", link: 1 }).chain

    assert_equal [ nil, [ place(1, MZONE, 3) ] ], chain.pluck(:targets)
    assert_equal [ true, nil ], chain.pluck(:negated)
    assert_empty marks({ type: "target", cards: [ place(1, MZONE, 3) ] }).chain
  end

  it "o monstro tomado leva o aviso da carta que está resolvendo, não o da última da corrente" do
    taken = move(place(1, MZONE, 0), place(0, MZONE, 2))
    chain = marks(link(1, SNATCH_STEAL), link(2, CHANGE_OF_HEART)).chain

    assert_equal [ { **place(0, MZONE, 2), kind: "control", value: SNATCH_STEAL, until: "while_source" } ],
                 marks({ type: "chain_solving", link: 1 }, taken, chain:).hints
    assert_equal [ CHANGE_OF_HEART ], marks(taken, chain:).hints.pluck(:value)
  end

  it "não é monstro tomado o que troca de zona do mesmo lado, vai para o Cemitério do dono ou anda fora de corrente" do
    chain = marks(link(1, CHANGE_OF_HEART)).chain
    moves = [ move(place(0, MZONE, 0), place(0, MZONE, 1)), move(place(0, MZONE, 0), place(1, GRAVE, 0)) ]

    moves.each { |event| assert_empty marks(event, chain:).hints }
    assert_empty marks(move(place(1, MZONE, 0), place(0, MZONE, 2))).hints
    assert_empty marks({ type: "chain_solving", link: 1 }, { type: "chain_end" }, move(place(1, MZONE, 0), place(0, MZONE, 2)), chain:).hints
  end
end
