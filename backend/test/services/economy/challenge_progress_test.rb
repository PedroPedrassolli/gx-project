require "test_helper"

class Economy::ChallengeProgressTest < ActiveSupport::TestCase
  LEO_AKABA = 212

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:match) { Match.create!(mode: "1x1", banlist: false, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: 10.minutes.ago, turn: 8) }
  let(:player) { match.players.create!(team: 0, seat: 0, user:, deck: { main: [], extra: [] }) }
  let(:stats) { { engine_win: true, result: :win, duel: {}, turns: 8, opponent_turn: false, win_reason: 1, summoned: [], used: [], finisher: nil } }

  before { match.players.create!(team: 1, seat: 1, character: "leo_akaba", deck: { main: [], extra: [] }) }

  def new_challenges = Economy::ChallengeProgress.new(match).complete(player, user, stats)[:new]

  it "conclui o desafio de época uma vez só, junto com os de sempre" do
    first = new_challenges

    assert_includes first, LEO_AKABA
    assert_operator first.min, :<, Economy::EraChallenges::FIRST
    assert_empty new_challenges
    assert_equal first.sort, user.user_challenges.pluck(:number).sort
  end
end
