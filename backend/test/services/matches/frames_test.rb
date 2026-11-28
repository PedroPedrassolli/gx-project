require "test_helper"

class Matches::FramesTest < ActiveSupport::TestCase
  it "só o passo com algo além de fase e turno vira quadro; passado o limite, os passos entram no último" do
    frames = Matches::Frames.new(2)
    steps = [ [], %w[phase], %w[summon], %w[phase move], %w[turn draw], %w[attack lp] ]
    steps.each_with_index do |types, step|
      frames.add(types.map { |type| { type: } }) { |count| { step:, count: } }
    end

    assert_equal [ { step: 2, count: 1 }, { step: 5, count: 6 } ], frames.list
  end
end
