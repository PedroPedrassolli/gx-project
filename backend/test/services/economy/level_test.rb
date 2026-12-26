require "test_helper"

class Economy::LevelTest < ActiveSupport::TestCase
  def gained(level:, dp_earned:, level_started_dp: 0) = Economy::Level.gained(User.new(level:, dp_earned:, level_started_dp:))

  it "cada 1.200 DP ganhos desde o último nível valem um nível" do
    assert_equal [ 0, 1, 2 ], [ 1_199, 1_200, 2_400 ].map { |dp_earned| gained(level: 1, dp_earned:) }
    assert_equal 1, gained(level: 26, dp_earned: 11_700, level_started_dp: 10_500)
  end

  it "o nível para no 99" do
    assert_equal 1, gained(level: 98, dp_earned: 1_000_000)
    assert_equal 0, gained(level: 99, dp_earned: 1_000_000)
  end
end
