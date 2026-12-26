require "test_helper"

class GameSettingsTest < ActiveSupport::TestCase
  let(:admin) { User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin") }

  def change(key, value, version: 0, reason: "Teste") = GameSettings.update!(key, value, admin:, reason:, version:)

  it "sem nada mudado, vale o padrão do código, e a loja, os personagens, as salas e o cadastro ficam ligados" do
    assert_equal({ "common" => 75, "rare" => 18, "super_rare" => 5, "ultra_rare" => 2 }, GameSettings.rarity_weights)
    assert_equal({ "short_turns" => 3, "short_minutes" => 1, "short_dp" => 10, "daily_cap" => 50_000 }, GameSettings.anti_farm)
    assert_equal({}, GameSettings.maintenance)
  end

  it "o valor mudado vale na hora, com quem mudou, e a mudança vai para a auditoria" do
    change("rarity_weights", { "common" => 70, "rare" => 20, "super_rare" => 6, "ultra_rare" => 4 })

    assert_equal 70, GameSettings.rarity_weights["common"]
    assert_equal [ admin.id, 1 ], GameSetting.sole.values_at(:updated_by_id, :version)
    action = AdminAction.sole
    assert_equal [ "setting", 75, 70 ], [ action.kind, action.before.dig("rarity_weights", "common"), action.after.dig("rarity_weights", "common") ]
  end

  it "a banlist fica mais solta para os rivais do DM só enquanto a era está aberta para todos" do
    forbidden = [ "Temple of the Kings", "Exchange of the Spirit", "Pot of Greed" ].each_with_index.map do |name, index|
      Card.create!(engine_code: 990_100 + index, name:, card_type: "Spell", source_page: 1)
    end
    Catalog::BanlistImport.new.call
    list = -> { forbidden.map { |card| BanlistEntry.find_by(card:)&.status } }
    closed = %w[forbidden forbidden forbidden]
    assert_equal closed, list.call

    change("new_eras", { "access" => "everyone" })
    lists = %w[admins everyone admins].each_with_index.map do |access, version|
      change("dm_era", { "access" => access }, version:)
      list.call
    end
    assert_equal [ closed, [ nil, "limited", "forbidden" ], closed ], lists

    change("dm_era", { "access" => "everyone" }, version: 3)
    GameSettings.reset!("new_eras", admin:, reason: "Teste", version: 1)
    assert_equal closed, list.call
  end

  it "recusa peso fora de 0 a 100, soma diferente de 100 e pacote sem nenhuma rara" do
    errors = [
      { "common" => "muitos", "rare" => 18, "super_rare" => 5, "ultra_rare" => 2 },
      { "common" => 76, "rare" => 18, "super_rare" => 5, "ultra_rare" => 2 },
      { "common" => 100, "rare" => 0, "super_rare" => 0, "ultra_rare" => 0 },
      { "common" => 101, "rare" => -1, "super_rare" => 0, "ultra_rare" => 0 }
    ].map { |value| assert_raises(GameSettings::Invalid) { change("rarity_weights", value) }.message }

    assert_equal [ "Comum: use um número inteiro de 0 a 100.", "Os pesos precisam somar 100.",
                   "Alguma raridade além da comum precisa ter peso.", "Comum: use um número inteiro de 0 a 100." ], errors
    assert_equal 0, GameSetting.count
  end

  it "o anti-farm aceita números dentro dos limites, e o interruptor desligado leva a mensagem" do
    change("anti_farm", { "short_turns" => "4", "short_minutes" => 3, "short_dp" => 20, "daily_cap" => 20_000 })
    error = assert_raises(GameSettings::Invalid) { change("anti_farm", { "short_turns" => 4, "short_minutes" => 3, "short_dp" => 20, "daily_cap" => 50 }, version: 1) }
    change("shop", { "enabled" => "false", "message" => " Arrumando a loja " })

    assert_equal [ 4, "Teto diário: use um número inteiro de 100 a 1000000." ], [ GameSettings.anti_farm["short_turns"], error.message ]
    assert_equal({ "shop" => "Arrumando a loja" }, GameSettings.maintenance)
    change("characters", { "enabled" => false, "message" => "" })
    assert_equal "Em manutenção. Volte daqui a pouco.", GameSettings.maintenance["characters"]
    assert_raises(GameSettings::Invalid) { change("rooms", { "enabled" => "talvez" }) }
    assert_raises(GameSettings::Invalid) { change("rooms", { "enabled" => false, "message" => "x" * 201 }) }
    assert_raises(GameSettings::Invalid) { change("tema", {}) }
  end

  it "as novas eras nascem desligadas e só aceitam uma das três posições" do
    assert_equal [ "off", false, false ], [ NewEras.access, NewEras.open?, NewEras.open_to?(admin) ]
    error = assert_raises(GameSettings::Invalid) { change("new_eras", { "access" => "testers" }) }
    assert_equal "Escolha quem vê as novas eras.", error.message

    change("new_eras", { "access" => "admins", "message" => "não entra" })
    assert_equal({ "access" => "admins", "bonus_percent" => 50 }, GameSetting.sole.value)
    assert_equal [ false, false, false, true ], [ NewEras.open?, NewEras.open_to?(nil), NewEras.open_to?(User.new), NewEras.open_to?(admin) ]
    change("new_eras", { "access" => "everyone" }, version: 1)
    assert_equal [ true, true ], [ NewEras.open?, NewEras.open_to?(nil) ]
  end

  it "a era DM nasce desligada e só aceita uma das três posições" do
    error = assert_raises(GameSettings::Invalid) { change("dm_era", { "access" => "testers" }) }
    assert_equal "Escolha quem vê a era DM.", error.message

    change("dm_era", { "access" => "admins", "bonus_percent" => 10 })
    assert_equal({ "access" => "admins" }, GameSetting.sole.value)
    GameSettings.reset!("dm_era", admin:, reason: "Volta", version: 1)
    assert_equal "off", DmEra.access
  end

  it "o prêmio por época nasce em 50%, aceita de 0 a 200, e a chave salva antes dele fica com o padrão" do
    GameSetting.create!(key: "new_eras", value: { access: "admins" }, version: 1)
    assert_equal [ 50, { "access" => "admins", "bonus_percent" => 50 } ], [ NewEras.bonus_percent, GameSettings.listing.find { |item| item[:key] == "new_eras" }[:value] ]

    error = assert_raises(GameSettings::Invalid) { change("new_eras", { "access" => "admins", "bonus_percent" => 201 }, version: 1) }
    assert_equal "Prêmio por época: use um número inteiro de 0 a 200.", error.message
    change("new_eras", { "access" => "admins", "bonus_percent" => "80" }, version: 1)
    assert_equal 80, NewEras.bonus_percent
  end

  it "quem editou uma versão velha recebe o conflito, e voltar ao padrão apaga a mudança e audita" do
    change("anti_farm", { "short_turns" => 4, "short_minutes" => 2, "short_dp" => 10, "daily_cap" => 15_000 })
    conflict = assert_raises(GameSettings::Conflict) { change("anti_farm", { "short_turns" => 5, "short_minutes" => 2, "short_dp" => 10, "daily_cap" => 15_000 }) }
    assert_equal "Outro admin mudou este valor. Confira o valor de agora.", conflict.message

    assert_raises(GameSettings::Conflict) { GameSettings.reset!("anti_farm", admin:, reason: "Volta", version: 0) }
    GameSettings.reset!("anti_farm", admin:, reason: "Volta", version: 1)
    assert_equal [ 3, 0, %w[setting setting] ], [ GameSettings.anti_farm["short_turns"], GameSetting.count, AdminAction.order(:id).pluck(:kind) ]
    assert_equal "Já está no padrão.", assert_raises(GameSettings::Invalid) { GameSettings.reset!("anti_farm", admin:, reason: "Volta", version: 0) }.message
  end

  it "dois admins criando a mesma mudança ao mesmo tempo: o segundo recebe o conflito" do
    GameSetting.create!(key: "shop", value: { "enabled" => false, "message" => "" })
    GameSetting.stubs(:lock).returns(stub(find_or_initialize_by: GameSetting.new(key: "shop")))

    assert_raises(GameSettings::Conflict) { change("shop", { "enabled" => true, "message" => "" }) }
  end

  it "a lista do admin diz o valor, o padrão, a versão e quem mudou" do
    change("shop", { "enabled" => false, "message" => "Arrumando" })
    shop = GameSettings.listing.find { |item| item[:key] == "shop" }

    assert_equal [ { "enabled" => false, "message" => "Arrumando" }, { "enabled" => true, "message" => "" }, 1, "Crowler" ],
                 shop.values_at(:value, :default, :version, :changed_by)
    assert_equal [ 0, nil ], GameSettings.listing.find { |item| item[:key] == "rooms" }.values_at(:version, :changed_by)
  end
end
