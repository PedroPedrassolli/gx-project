require "test_helper"

class Economy::DailyMissionsTest < ActiveSupport::TestCase
  DAY = Date.new(2026, 12, 13)
  NOON = Time.zone.local(2026, 12, 13, 12)

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }

  def mission(id) = Economy::DailyMissions.all.find { |item| item["id"] == id }

  def played(result = :win, at: NOON, turns: 6, character: false, counters: {})
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: at - 10.minutes, finished_at: at,
                          status: "finished", winner_team: result == :loss ? 1 : 0, turn: turns, finish_reason: "duel",
                          stats: { "teams" => [ counters, {} ] })
    match.players.create!(user:, team: 0, seat: 0, deck: {})
    match.players.create!(team: 1, seat: 1, deck: {}, character: "chumley") if character
    match
  end

  def award(match = played) = Economy::DailyMissions.new(user, DAY).award(match)

  it "o dia tem 2 missões de cada dificuldade, as mesmas o dia todo, e o arquivo só usa contagens que existem" do
    week = (0..6).map { |offset| Economy::DailyMissions.of_day(DAY + offset).pluck("id") }

    assert_equal({ "facil" => 2, "media" => 2, "dificil" => 2 }, Economy::DailyMissions.of_day(DAY).pluck("dificuldade").tally)
    assert_equal week.first, Economy::DailyMissions.of_day(DAY).pluck("id")
    assert_operator week.uniq.size, :>, 1
    goals = Economy::DailyMissions.all.map { |item| item["objetivo"].keys.sole }
    assert_empty goals - %w[duelos vitorias vitorias_contra_personagens vitorias_contra_epoca_mais_nova extra_summons] - Economy::Challenges::COUNTS.map(&:first)
    assert_equal [ 100, 250, 500 ], Economy::DailyMissions.all.group_by { |item| item["dificuldade"] }.values.map { |items| items.pluck("dp").uniq.sole }
    assert(Economy::DailyMissions.all.all? { |item| item["nome"].scan("%s").one? && item["nome"].count("0-9").zero? })
  end

  it "vencer um personagem de uma época mais nova que o deck conta; o de uma mais velha, não" do
    Economy::DailyMissions.stubs(:of_day).returns([ mission("rival_do_futuro_1") ])

    assert_empty award(played(character: true))
    match = played
    match.players.create!(team: 1, seat: 1, deck: {}, character: "yuya")
    assert_equal [ [ "Missão de hoje: Vencer 1 duelista de uma época mais nova que o seu deck", 500 ] ],
                 award(match).map { |line| line.values_at(:label, :dp) }
  end

  it "com vários duelos no dia, a época das cartas sai de uma consulta só" do
    Economy::DailyMissions.stubs(:of_day).returns([ mission("rival_do_futuro_1") ])
    3.times do
      match = played
      match.players.sole.update!(deck: { main: [ 1 ] })
      match.players.create!(team: 1, seat: 1, deck: {}, character: "yuya")
    end

    assert_queries_match(/FROM "cards"/, count: 1) { Economy::DailyMissions.new(user, DAY).progress }
  end

  it "conta só os duelos do dia que não são curtos e paga cada missão uma vez, com o DP contando para o nível" do
    Economy::DailyMissions.stubs(:of_day).returns(%w[jogar_2 vencer_1 personagens_2 magias_5].map { |id| mission(id) })
    played(at: NOON - 1.day, counters: { "spells" => 9 })
    played(turns: 1, counters: { "spells" => 9 })

    assert_empty award(played(:loss, counters: { "spells" => 3 }))
    assert_equal [ [ "Missão de hoje: Jogar 2 duelos", 100 ], [ "Missão de hoje: Vencer 1 duelo", 100 ], [ "Missão de hoje: Ativar 5 magias", 100 ] ],
                 award(played(character: true, counters: { "spells" => 2 })).map { |line| line.values_at(:label, :dp) }
    assert_empty award

    progress = Economy::DailyMissions.new(user, DAY).progress
    assert_equal [ [ 2, 2, true ], [ 1, 1, true ], [ 1, 2, false ], [ 5, 5, true ] ], progress.map { |item| item.values_at(:progress, :target, :done) }
    assert_equal [ "personagens_2", "media", "Média", 250 ], progress.third.values_at(:id, :difficulty, :difficulty_label, :dp)
    assert_equal [ 300, 300 ], [ Economy::Ledger.balance(user), user.reload.dp_earned ]
    assert_equal "missao_do_dia:2026-12-13:jogar_2", user.dp_transactions.order(:id).first.key
  end

  it "duelo curto contra personagem por desistência não conta, e as missões de outro dia começam do zero" do
    Economy::DailyMissions.stubs(:of_day).returns([ mission("vencer_1") ])
    surrendered = played(character: true)
    surrendered.update!(finish_reason: "surrender")

    assert_empty award(surrendered)
    assert_equal 1, award.size
    assert_equal [ [ 0, false ] ], Economy::DailyMissions.new(user, DAY + 1).progress.map { |item| item.values_at(:progress, :done) }
  end
end
