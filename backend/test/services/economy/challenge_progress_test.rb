require "test_helper"

class Economy::ChallengeProgressTest < ActiveSupport::TestCase
  LEO_AKABA = 212

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:match) { Match.create!(mode: "1x1", banlist: false, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: 10.minutes.ago, turn: 8) }
  let(:player) { match.players.create!(team: 0, seat: 0, user:, deck: { main: [], extra: [] }) }
  let(:stats) { { engine_win: true, result: :win, duel: {}, turns: 8, opponent_turn: false, win_reason: 1, summoned: [], used: [], finisher: nil } }

  before { match.players.create!(team: 1, seat: 1, character: "leo_akaba", deck: { main: [], extra: [] }) }

  def complete = Economy::ChallengeProgress.new(match).complete(player, user, stats)
  def new_challenges = complete[:new]

  it "conclui o desafio de época uma vez só, junto com os de sempre" do
    first = new_challenges

    assert_includes first, LEO_AKABA
    assert_operator first.min, :<, Economy::EraChallenges::FIRST
    assert_empty new_challenges
    assert_equal first.sort, user.user_challenges.pluck(:number).sort
  end

  it "derrota não conclui desafio de vencer, nem vitória porque o outro saiu" do
    stats[:result] = :loss
    assert_not_includes new_challenges, LEO_AKABA
    stats.merge!(result: :win, engine_win: false)
    assert_not_includes new_challenges, LEO_AKABA
  end

  it "o total soma os que o jogador já tinha com os novos" do
    user.user_challenges.create!(number: 209, match:)
    result = complete

    assert_not_includes result[:new], 209
    assert_equal result[:new].size + 1, result[:total]
  end

  it "carta nova no Extra Deck também conta: o deck deixa de ser só de DM e GX" do
    old_deck_against_arcv = 207
    Card.create!(engine_code: 1, name: "Neos", source_revision: 1, era: "gx")
    Card.create!(engine_code: 2, name: "Odd-Eyes", source_revision: 1, era: "arcv")
    player.update!(deck: { main: [ 1 ], extra: [ 2 ] })
    assert_not_includes new_challenges, old_deck_against_arcv

    player.update!(deck: { main: [ 1 ], extra: [] })
    assert_includes new_challenges, old_deck_against_arcv
  end
end
