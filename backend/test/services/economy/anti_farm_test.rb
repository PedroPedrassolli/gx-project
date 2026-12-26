require "test_helper"

class Economy::AntiFarmTest < ActiveSupport::TestCase
  def apply(subtotal, short: false, earned_today: 0) = Economy::AntiFarm.apply(subtotal, short:, earned_today:)

  it "duelo normal paga tudo, sem corte, mesmo jogando de novo com a mesma pessoa" do
    assert_equal({ total: 800, cuts: [] }, apply(800))
  end

  it "duelo curto paga só 10" do
    result = apply(800, short: true)
    assert_equal [ 10, [ "short" ], -790 ], [ result[:total], result[:cuts].pluck(:key), result[:cuts].sole[:dp] ]
  end

  it "quem ganharia exatamente o limite não vê corte nenhum" do
    assert_equal({ total: 10, cuts: [] }, apply(10, short: true))
    assert_equal({ total: 800, cuts: [] }, apply(800, earned_today: 49_200))
  end

  it "duelo com 3 turnos e 1 minuto já não é curto; com menos de um dos dois, é" do
    short = lambda do |turn, seconds, bot: nil, finish_reason: "duel"|
      Economy::AntiFarm.short?(Struct.new(:turn, :started_at, :finished_at, :bot, :finish_reason).new(turn, Time.zone.at(0), Time.zone.at(seconds), bot, finish_reason))
    end

    assert_equal [ false, true, true ], [ short.call(3, 60), short.call(2, 60), short.call(3, 59) ]
    assert_equal [ true, true, false ], %w[surrender timeout duel].map { |finish_reason| short.call(20, 900, bot: true, finish_reason:) }
    assert_not short.call(20, 900, finish_reason: "surrender")
  end

  it "os valores mudados pelo admin valem no corte e no texto" do
    GameSettings.update!("anti_farm", { "short_turns" => 4, "short_minutes" => 5, "short_dp" => 25, "daily_cap" => 1_000 },
                         admin: User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin"), reason: "Teste", version: 0)

    assert_equal [ 25, "Duelo curto (menos de 4 turnos ou de 5 minutos)" ], apply(800, short: true).then { |result| [ result[:total], result[:cuts].first[:label] ] }
    assert_equal 200, apply(800, earned_today: 800)[:total]
    assert_equal "Conta a vitória de todo duelo com pelo menos 4 turnos e 5 minutos.", Economy::AntiFarm.mission_hint
  end

  it "o texto do duelo curto fica no singular com 1 e deixa de fora o que está em zero" do
    assert_equal "Duelo curto (menos de 3 turnos ou de 1 minuto)", apply(800, short: true)[:cuts].sole[:label]
    assert_equal "Conta a vitória de todo duelo com pelo menos 3 turnos e 1 minuto.", Economy::AntiFarm.mission_hint
    assert_equal "Contam os duelos do dia com pelo menos 3 turnos e 1 minuto. Missões novas à meia-noite (horário de Brasília).",
                 Economy::AntiFarm.daily_hint

    admin = User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin")
    GameSettings.update!("anti_farm", { "short_turns" => 1, "short_minutes" => 0, "short_dp" => 10, "daily_cap" => 50_000 }, admin:, reason: "Teste", version: 0)
    assert_equal "Duelo curto (menos de 1 turno)", apply(800, short: true)[:cuts].sole[:label]
    GameSettings.update!("anti_farm", { "short_turns" => 0, "short_minutes" => 0, "short_dp" => 10, "daily_cap" => 50_000 }, admin:, reason: "Teste", version: 1)
    assert_equal "Conta a vitória de todo duelo.", Economy::AntiFarm.mission_hint
    assert_equal "Contam todos os duelos do dia. Missões novas à meia-noite (horário de Brasília).", Economy::AntiFarm.daily_hint
  end

  it "teto diário de 50.000 DP em duelos, igual para conta nova" do
    assert_equal 300, apply(800, earned_today: 49_700)[:total]
    assert_equal 0, apply(800, earned_today: 50_200)[:total]
    result = apply(800, earned_today: 49_700)
    assert_equal [ "Teto de 50.000 DP por dia em duelos", -500 ], result[:cuts].sole.values_at(:label, :dp)
  end
end
