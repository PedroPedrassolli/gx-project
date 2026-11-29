require "test_helper"

class Matches::CleanupTest < ActiveSupport::TestCase
  def match(status:, days_ago:)
    Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], status:, started_at: days_ago.days.ago,
                  finished_at: (days_ago.days.ago if status == "finished")).tap do |match|
      match.players.create!(team: 0, seat: 0, deck: { main: [], extra: [] })
      match.responses.create!(seq: 0, team: 0, bytes: "x")
    end
  end

  it "tira do banco as partidas acabadas há mais de 7 dias, com jogadores e respostas, e nunca a que está em andamento" do
    old = match(status: "finished", days_ago: 8)
    recent = match(status: "finished", days_ago: 6)
    dueling = match(status: "dueling", days_ago: 40)

    assert_equal 1, Matches::Cleanup.call
    assert_equal [ recent.id, dueling.id ].sort, Match.pluck(:id).sort
    assert_equal [ 0, 0 ], [ MatchPlayer.where(match_id: old.id).count, MatchResponse.where(match_id: old.id).count ]
  end

  it "o que aponta para a partida fica: extrato de DP, desafios, missões, vitórias, contadores, reports e auditoria" do
    old = match(status: "finished", days_ago: 8)
    user = User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+")
    Economy::Ledger.post!(user, 30, reason: "duel", key: "partida:#{old.id}", ref: old)
    challenge = user.user_challenges.create!(number: 1, match: old)
    mission = MissionCompletion.create!(user:, mission: "vitoria", period: "2026-11-29", match: old)
    user.character_wins.create!(character: "chumley", wins: 1)
    PlayerRecord.create!(user:, player_wins: 1)
    report = BugReport.create!(reason: "duel", user:, context: { "duel" => { "match_id" => old.id } })
    report.update_columns(match_id: old.id)
    action = AdminAction.create!(kind: "end_match", reason: "Travou", match: old)

    Matches::Cleanup.call

    assert_equal [ 30, 1, 1, 1 ], [ user.dp_transactions.sole.amount, CharacterWin.count, PlayerRecord.count, UserChallenge.count ]
    assert_equal [ nil, nil, nil, nil ], [ challenge.reload.match_id, mission.reload.match_id, report.reload.match_id, action.reload.match_id ]
  end
end
