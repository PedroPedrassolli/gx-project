require "test_helper"

class PlayerRecordTest < ActiveSupport::TestCase
  let(:jaden) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:syrus) { User.create!(email: "syrus@example.com", password: "duelista123", nickname: "Syrus", age_group: "18+") }

  def finished(winner:, reason: "duel", character: nil, at: Time.current, status: "finished")
    match = Match.create!(banlist: false, destiny_draw: false, seed: [ 1 ], started_at: at - 5.minutes, status:,
                          winner_team: winner, finish_reason: reason, finished_at: at)
    match.players.create!(team: 0, seat: 0, user: jaden, deck: {})
    match.players.create!(team: 1, seat: 1, deck: {}, **(character ? { character: } : { user: syrus }))
    match
  end

  def record(user) = PlayerRecord.find_by!(user:).slice(*PlayerRecord::COUNTERS).to_h

  def counters(**values) = PlayerRecord::COUNTERS.index_with(0).merge(values.stringify_keys)

  it "conta vitória, derrota e a sequência dos dois lados de um duelo entre jogadores" do
    PlayerRecord.count!(finished(winner: 0))
    PlayerRecord.count!(finished(winner: 0))

    assert_equal counters(player_wins: 2, streak: 2, best_streak: 2), record(jaden)
    assert_equal counters(player_losses: 2), record(syrus)
  end

  it "empate e derrota zeram a sequência, a melhor fica; desistir conta para quem desistiu" do
    [ finished(winner: 0), finished(winner: 0), finished(winner: nil, reason: "time_limit"), finished(winner: 0),
      finished(winner: 1, reason: "surrender"), finished(winner: 1, reason: "timeout") ].each { |match| PlayerRecord.count!(match) }

    assert_equal counters(player_wins: 3, player_draws: 1, player_losses: 2, surrenders: 1, best_streak: 2), record(jaden)
    assert_equal counters(player_wins: 2, player_draws: 1, player_losses: 3, streak: 2, best_streak: 2), record(syrus)
  end

  it "contra personagem conta à parte, e só do lado de quem tem conta" do
    PlayerRecord.count!(finished(winner: 0, character: "chumley"))
    PlayerRecord.count!(finished(winner: 1, character: "chumley", reason: "surrender"))

    assert_equal counters(character_wins: 1, character_losses: 1, surrenders: 1, best_streak: 1), record(jaden)
    assert_equal 1, PlayerRecord.count
  end

  it "o duelo encerrado pelo admin não conta" do
    PlayerRecord.count!(finished(winner: nil, reason: "admin"))

    assert_equal 0, PlayerRecord.count
  end

  it "some com a conta" do
    PlayerRecord.count!(finished(winner: 0))
    jaden.destroy!

    assert_equal [ syrus.id ], PlayerRecord.pluck(:user_id)
  end

  it "conta as vitórias das missões e a sequência: a vitória curta não soma nem quebra, derrota e empate zeram" do
    [ [ :win, true ], [ :win, true ], [ :win, false ], [ :win, true ] ].each { |result, counts| PlayerRecord.count_mission!(jaden, result:, counts:) }

    assert_equal [ 3, 3 ], PlayerRecord.find_by!(user: jaden).values_at(:mission_wins, :mission_streak)

    PlayerRecord.count_mission!(jaden, result: :draw, counts: false)
    PlayerRecord.count_mission!(jaden, result: :win, counts: true)
    PlayerRecord.count_mission!(jaden, result: :loss, counts: false)

    assert_equal [ 4, 0 ], PlayerRecord.find_by!(user: jaden).values_at(:mission_wins, :mission_streak)
  end
end
