require "test_helper"

class Economy::LevelTest < ActiveSupport::TestCase
  def gained(level:, dp:, started: 0) = Economy::Level.gained(User.new(level:, dp_earned: dp, level_started_dp: started))

  it "sobe 1 nível a cada 1.200 DP ganhos desde o começo do nível atual" do
    assert_equal [ 0, 1, 1, 2 ], [ 1_199, 1_200, 2_399, 2_400 ].map { |dp| gained(level: 5, dp:) }
    assert_equal [ 0, 1 ], [ 6_199, 6_200 ].map { |dp| gained(level: 5, dp:, started: 5_000) }
  end

  it "para no nível 99, mesmo com DP para subir mais" do
    assert_equal [ 1, 0 ], [ 98, 99 ].map { |level| gained(level:, dp: 12_000) }
  end
end
