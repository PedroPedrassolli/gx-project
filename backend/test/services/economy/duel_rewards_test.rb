require "test_helper"

class Economy::DuelRewardsTest < ActiveSupport::TestCase
  include StarterDeckCards
  include CharacterCards

  def player(name, **attributes)
    User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **attributes)
  end

  let(:jaden) { player("Jaden", created_at: 30.days.ago) }
  let(:syrus) { player("Syrus", created_at: 30.days.ago) }

  before do
    load_starter_deck_cards
    Economy::DailyMissions.stubs(:of_day).returns([])
  end

  def match(turns: 6, minutes: 10)
    @room ||= Room.create!(owner: jaden, code: Room.new_code).tap do |room|
      [ jaden, syrus ].each_with_index do |user, seat|
        Decks::EraStarter.give_first(user)
        room.players.create!(user:, seat:, deck: user.decks.sole)
      end
    end
    @room.players.update_all(ready: true)
    Matches::Start.new(@room, first_seat: 0).call.tap { |match| match.update!(turn: turns, started_at: minutes.minutes.ago) }
  end

  def surrender(match) = Matches::Game.new(match).surrender!(1)

  def rewards(user, match) = match.players.find_by!(user:).rewards

  it "credita os bônus dos dois no razão e guarda o resumo para a tela de resultado" do
    played = match
    surrender(played)

    won = rewards(jaden, played)
    assert_equal({ "prize" => 300, "win_prize" => 200, "level" => 2, "turns" => 12, "network_win" => 50, "duelist" => 90,
                   "no_spells" => 15, "no_traps" => 15, "no_special" => 10 },
                 won["lines"].to_h { |line| line.values_at("key", "dp") })
    assert_equal [ 694, [], 694, 1 ], won.values_at("total", "cuts", "balance", "level")
    assert_equal({ "prize" => 300, "level" => 2, "loss" => 10, "turns" => 6 }, rewards(syrus, played)["lines"].to_h { |line| line.values_at("key", "dp") })
    assert_equal [ 318, 318, 1 ], rewards(syrus, played).values_at("total", "balance", "level")
    assert_equal [ [ "duel", "partida:#{played.id}", 694 ] ], jaden.dp_transactions.order(:id).map { |line| [ line.reason, line.key, line.amount ] }
  end

  it "contra um personagem das eras novas, a época do deck é a da carta mais nova dele" do
    codes = { "gx" => 111, "zexal" => 222 }.map { |era, code| Card.create!(name: era, card_type: "Spell", engine_code: code, era:, source_revision: 1).engine_code }
    Card.create!(name: "Odd-Eyes Pendulum Dragon", card_type: "Monster", engine_code: 333, era: "arcv", source_revision: 1)
    label = ->(deck) do
      played = Match.create!(mode: "1x1", banlist: false, destiny_draw: true, seed: [ 1, 2, 3, 4 ], started_at: 10.minutes.ago, turn: 6)
      played.players.create!(team: 0, seat: 0, user: jaden, deck:)
      played.players.create!(team: 1, seat: 1, character: "yuya", deck: { main: [], extra: [] })
      Matches::Game.new(played).surrender!(1)
      rewards(jaden, played)["lines"].find { |line| line["key"] == "era" }&.fetch("label")
    end

    assert_equal "Deck do GX contra o Arc-V: 3 épocas de diferença", label.call({ main: [ codes.first ], extra: [] })
    assert_equal "Deck do ZEXAL contra o Arc-V: 1 época de diferença", label.call({ main: [ codes.first ], extra: [ codes.last ] })
  end

  it "o deck só do DM está uma época atrás do GX; com uma carta do GX, está na mesma" do
    [ [ "Kuriboh", 111, "dm" ], [ "Elemental HERO Sparkman", 222, "gx" ] ].each do |name, engine_code, era|
      Card.create!(name:, card_type: "Monster", engine_code:, era:, source_revision: 1)
    end
    load_character_cards("chumley")
    label = lambda do |codes|
      played = Match.create!(mode: "1x1", banlist: false, destiny_draw: true, seed: [ 1, 2, 3, 4 ], started_at: 10.minutes.ago, turn: 6)
      played.players.create!(team: 0, seat: 0, user: jaden, deck: { main: codes, extra: [] })
      played.players.create!(team: 1, seat: 1, character: "chumley", deck: { main: [], extra: [] })
      Matches::Game.new(played).surrender!(1)
      rewards(jaden, played)["lines"].find { |line| line["key"] == "era" }&.values_at("label", "dp")
    end

    assert_equal [ "Deck do DM contra o GX: 1 época de diferença", 20 ], label.call([ 111 ])
    assert_nil label.call([ 111, 222 ])
  end

  it "contra o computador: o bônus do personagem na vitória; desistir paga como duelo curto" do
    load_character_cards("chumley")
    duel = ->(winner) do
      Match.create!(mode: "1x1", banlist: false, destiny_draw: true, seed: [ 1, 2, 3, 4 ], started_at: 10.minutes.ago, turn: 6).tap do |played|
        played.players.create!(team: 0, seat: 0, user: jaden, deck: { main: [], extra: [] })
        played.players.create!(team: 1, seat: 1, character: "chumley", deck: { main: [], extra: [] })
        Matches::Game.new(played).surrender!(1 - winner)
      end
    end

    won = rewards(jaden, duel.call(0))
    assert_equal [ "character", "Vitória contra Chumley", 40 ], won["lines"].find { |line| line["key"] == "character" }.values_at("key", "label", "dp")
    assert_not won["lines"].any? { |line| line["key"] == "network_win" }
    assert_equal [ 10, [ "short" ] ], rewards(jaden, duel.call(1)).then { |data| [ data["total"], data["cuts"].pluck("key") ] }
  end

  it "o duelo curto segue os turnos e os minutos que o admin escolheu" do
    admin = User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin")
    GameSettings.update!("anti_farm", { "short_turns" => 8, "short_minutes" => 2, "short_dp" => 10, "daily_cap" => 15_000 },
                         admin:, reason: "Teste", version: 0)
    surrender(match(turns: 6, minutes: 10))

    assert_equal [ "short" ], rewards(jaden, Match.last)["cuts"].pluck("key")
  end

  it "duelo curto que conclui um desafio novo não perde DP; quem não concluiu nada continua com o corte" do
    played = match(turns: 2)
    played.update!(stats: { "teams" => [ { "battle_damage" => 10_000 }, {} ], "state" => { "turn_lp" => [ 8000, 8000 ] } })
    surrender(played)

    assert_equal [ [], [ "short" ] ], [ jaden, syrus ].map { |user| rewards(user, played)["cuts"].pluck("key") }
    assert_equal [ 1 ], rewards(jaden, played)["challenges"].pluck("number")
  end

  it "duelo curto paga só 10, e jogar de novo com a mesma pessoa no dia paga tudo" do
    surrender(match(turns: 2))
    assert_equal [ 10, [ "short" ] ], rewards(jaden, Match.last).then { |data| [ data["total"], data["cuts"].pluck("key") ] }

    3.times { surrender(match) }
    data = rewards(jaden, Match.last)
    assert_equal [ [], data["lines"].sum { |line| line["dp"] } ], [ data["cuts"], data["total"] - data["level_ups"].sum { |line| line["dp"] } ]
  end

  it "o DP de duelo sobe o nível a cada 1.200, cada nível novo paga 100, e esse DP não conta para o nível" do
    jaden.update!(dp_earned: 2_300)
    played = match
    surrender(played)

    assert_equal [ { "key" => "level_up", "label" => "Subiu para o nível 3", "dp" => 200 } ], rewards(jaden, played)["level_ups"]
    assert_equal [ 894, 3, 894, 2_994 ], [ rewards(jaden, played)["total"], jaden.reload.level, Economy::Ledger.balance(jaden), jaden.dp_earned ]
    assert_equal 2_400, jaden.level_started_dp
  end

  it "a missão do dia concluída no duelo paga o DP, entra no resultado e conta para o nível" do
    mission = Economy::DailyMissions.all.find { |item| item["id"] == "vencer_1" }
    Economy::DailyMissions.stubs(:of_day).returns([ mission ])
    jaden.update!(dp_earned: 1_000)
    played = match
    surrender(played)

    assert_equal [ { "key" => "daily_mission", "label" => "Missão de hoje: Vencer 1 duelo", "dp" => 100 } ], rewards(jaden, played)["daily"]
    assert_equal [ [], 694 ], rewards(syrus, played).values_at("daily", "total").then { |daily, total| [ daily, total - 318 + 694 ] }
    assert_equal [ 694 + 100 + 100, 2, 1_794 ], [ rewards(jaden, played)["total"], jaden.reload.level, jaden.dp_earned ]
  end

  it "cada nível custa 1.200 DP a partir do nível atual, em qualquer nível" do
    syrus.update!(level: 20, dp_earned: 6_000, level_started_dp: 6_000)
    jaden.update!(level: 20, dp_earned: 6_000, level_started_dp: 5_000)
    surrender(match)

    assert_equal [ [ 20, 6_000 ], [ 21, 6_200 ] ], [ syrus, jaden ].map { |user| user.reload.slice(:level, :level_started_dp).values }
    assert_equal [ [], [ "Subiu para o nível 21" ] ], [ syrus, jaden ].map { |user| rewards(user, Match.last)["level_ups"].pluck("label") }
  end

  it "as contas do duelo viram bônus, com o nome das cartas invocadas e usadas" do
    Card.insert_all!([ [ 1, "Gate Guardian" ], [ 2, "Illusion Gate" ], [ 3, "Skull Servant" ] ].map do |code, name|
      { engine_code: code, name:, card_type: "Monster", monster_types: [], source_revision: 1 }
    end)
    played = match
    played.update!(stats: { "teams" => [ { "summoned" => [ 1, 9 ], "used" => [ 2 ], "max_chain" => 3, "spells" => 1 }, {} ],
                            "state" => { "last_hit" => { "team" => 0, "exact" => true, "code" => 3 }, "turn_lp" => [ 8000, 8000 ] } })
    surrender(played)

    assert_equal [ "Corrente de 3 elos", "Invocou Gate Guardian", "Usou Illusion Gate" ],
                 rewards(jaden, played)["lines"].pluck("label") & [ "Corrente de 3 elos", "Invocou Gate Guardian", "Usou Illusion Gate" ]
  end

  it "os desafios concluídos ficam com o jogador, aparecem no resultado e pagam 2 DP cada, em todo duelo" do
    played = match
    played.update!(stats: { "teams" => [ { "battle_damage" => 10_000, "max_chain" => 4 }, {} ], "state" => { "turn_lp" => [ 8000, 8000 ] } })
    surrender(played)

    assert_equal [ { "number" => 1, "label" => "Causar 10.000 ou mais de dano de batalha num duelo" }, { "number" => 21, "label" => "Formar uma corrente de 4 elos" } ],
                 rewards(jaden, played)["challenges"]
    assert_equal [ [ 1, played.id ], [ 21, played.id ] ], jaden.user_challenges.order(:number).pluck(:number, :match_id)
    assert_includes rewards(jaden, played)["lines"], { "key" => "challenges", "label" => "Desafios concluídos (2)", "dp" => 4 }
    assert_empty rewards(syrus, played)["challenges"]

    surrender(match)
    assert_empty rewards(jaden, Match.last)["challenges"]
    assert_equal 4, rewards(jaden, Match.last)["lines"].find { |line| line["key"] == "challenges" }["dp"]
  end

  it "os desafios de vencer olham o deck usado e só valem na vitória da engine" do
    played = match
    surrender(played)
    assert_empty jaden.user_challenges

    again = match
    again.update!(status: "finished", winner_team: 0, finish_reason: "duel", win_reason: 1, finished_at: Time.current)
    Economy::DuelRewards.new(again, [ { lp: 8000, deck: 30 }, { lp: 0, deck: 30 } ]).call

    assert_equal [ 27, 31, 99, 101, 102, 103 ], jaden.user_challenges.order(:number).pluck(:number)
    assert_empty syrus.user_challenges
  end

  it "o desafio que pede uma carta reconhece a carta usada no duelo" do
    Card.create!(engine_code: 990_001, name: "Huge Revolution", card_type: "Trap", source_page: 1)
    won = match
    won.update!(status: "finished", winner_team: 0, finish_reason: "duel", win_reason: 1, finished_at: Time.current,
                stats: { "teams" => [ { "used" => [ 990_001 ] }, {} ], "state" => { "turn_lp" => [ 8000, 8000 ] } })
    Economy::DuelRewards.new(won, [ { lp: 8000, deck: 30 }, { lp: 0, deck: 30 } ]).call

    assert_includes rewards(jaden, won)["challenges"].pluck("label"), "Usar Enorme Revolução e vencer"
  end

  it "a vitória conta para missão sempre que o duelo não é curto, mesmo contra a mesma pessoa" do
    Economy::Missions.any_instance.expects(:award).times(4).returns([ { name: "Torneio Slifer Vermelho", card: nil, packs: [ "Test of Luck" ] } ])
    surrender(match(turns: 2))
    assert_equal [ false, [] ], [ Match.last.players.find_by!(user: jaden).mission_win, rewards(jaden, Match.last)["missions"] ]

    4.times { surrender(match) }
    assert_equal [ true, false ], Match.last.players.order(:team).pluck(:mission_win)
    assert_equal [ { "name" => "Torneio Slifer Vermelho", "card" => nil, "packs" => [ "Test of Luck" ] } ], rewards(jaden, Match.last)["missions"]
    assert_equal [ 4, 4 ], jaden.player_record.reload.values_at(:mission_wins, :mission_streak)
    assert_equal [ 0, 0 ], syrus.player_record.reload.values_at(:mission_wins, :mission_streak)
  end

  it "quem apagou a conta fica de fora" do
    played = match
    syrus.destroy!
    surrender(played)

    assert_nil played.players.find_by(team: 1).rewards
    assert_equal 694, rewards(jaden, played)["total"]
  end
end
