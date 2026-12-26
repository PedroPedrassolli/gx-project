require "test_helper"

class DmPacksTest < ActionDispatch::IntegrationTest
  include CatalogFixture

  let(:player) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:admin) { User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin") }
  let(:old_pack) { Pack.find_by!(name: "Pack A") }
  let(:new_pack) do
    Pack.create!(name: "Muralha", position: 1, price: 50, cards_per_pack: 5, availability: { regra: "nivel", nivel: 40 }, source_revision: 1,
                 era: "gx", dm_era: true, dm_cover: wall.engine_code, dm_sources: [ "Pack A" ])
  end
  let(:wall) { Card.find_by!(name: "Clear Wall") }
  let(:trap) { Card.find_by!(name: "Trap Hole") }

  before do
    load_catalog
    GameSetting.create!(key: "new_eras", value: { access: "everyone" })
    old_pack.update!(era: "dm")
    old_pack.pack_cards.find_by!(card: wall).update!(dm_era: false)
    new_pack.pack_cards.create!(card: trap, rarity: "ultra_rare", dm_era: true)
    new_pack.pack_cards.create!(card: wall, rarity: "common", dm_era: true)
    Catalog::Snapshot.reset!
  end

  def open_to(access)
    GameSetting.find_or_initialize_by(key: "dm_era").update!(value: { access: })
    Current.reset
    Catalog::Snapshot.reset!
  end

  def log_in(user) = post(api_session_path, params: { email: user.email, password: "duelista123" }, as: :json)

  def data(path)
    get path
    response.parsed_body["data"]
  end

  def shop = data(api_shop_path)["packs"].index_by { |pack| pack["name"] }
  def catalog = data(api_packs_path).index_by { |pack| pack["name"] }
  def buy(pack, key) = post(purchases_api_shop_path, params: { pack_id: pack.id, count: 1, key: }, as: :json)
  def open_without_ultra(pack, times) = times.times { |index| player.pack_openings.create!(pack:, purchase_key: "#{pack.id}-#{index}", position: 0, seed: 1, cards: [ { id: 1, rarity: "rare" } ]) }

  def assert_same_as_before
    assert_not_includes shop.keys, "Muralha"
    assert_equal 2, shop.dig("Pack A", "card_count")
    assert_includes catalog.dig("Pack A", "card_ids"), wall.id
    assert_equal [ false, "gx" ], [ catalog.key?("Muralha"), catalog.dig("Pack A", "era") ]
    assert_equal [ old_pack.id ], data(api_card_path(wall))["packs"].pluck("id") & [ old_pack.id, new_pack.id ]
    buy(new_pack, "compra-0001")
    assert_response :not_found
  end

  it "com a era DM fechada, a loja e o catálogo são os de sempre, para o jogador e para o admin" do
    [ player, admin ].each do |user|
      log_in(user)
      assert_same_as_before
    end
  end

  it "só para admins: o admin vê os pacotes de cada época; o jogador continua com os de sempre" do
    open_to("admins")
    log_in(player)
    assert_same_as_before

    log_in(admin)
    assert_equal [ "Muralha", "Pack A" ], (shop.keys & [ "Muralha", "Pack A" ]).sort
  end

  it "aberta, cada pacote mostra só as cartas da época dele, com a capa escolhida" do
    open_to("everyone")
    log_in(player)

    assert_equal [ 1, 2 ], [ shop.dig("Pack A", "card_count"), shop.dig("Muralha", "card_count") ]
    assert_equal [ "dm", "gx" ], catalog.values_at("Pack A", "Muralha").pluck("era")
    assert_not_includes catalog.dig("Pack A", "card_ids"), wall.id
    assert_equal [ [ trap.id, wall.id ].sort, wall.id ], catalog["Muralha"].values_at("card_ids", "cover")
    assert_equal [ new_pack.id ], data(api_card_path(wall))["packs"].pluck("id") & [ old_pack.id, new_pack.id ]
    assert_equal({ "common" => 75, "ultra_rare" => 2 }, shop.dig("Muralha", "chances"))
  end

  it "sem capa escolhida, a capa é a da carta mais rara; e a escolhida não se repete em outro pacote" do
    new_pack.update!(dm_cover: nil)
    open_to("everyone")

    assert_equal trap.id, catalog.dig("Muralha", "cover")
  end

  it "a compra só dá carta que está no pacote daquela época" do
    open_to("everyone")
    log_in(player)
    Economy::Ledger.post!(player, 5_000, reason: "duel", key: "partida:1")
    10.times { |index| buy(old_pack, "compra-antigo-#{index}") }
    10.times { |index| buy(new_pack, "compra-novo-#{index}") }

    drawn = player.pack_openings.group_by(&:pack_id).transform_values { |rows| rows.flat_map(&:cards).pluck("id").uniq.sort }
    assert_equal [ trap.id, wall.id ].sort, drawn.fetch(new_pack.id)
    assert_not_includes drawn.fetch(old_pack.id), wall.id
  end

  it "quem já tinha liberado o pacote de onde as cartas saíram abre o novo; quem não tinha vê a regra dele" do
    old_pack.update!(availability: { regra: "vitoria", personagem: "yusei" })
    open_to("everyone")
    log_in(player)
    assert_equal [ false, "Chegue ao nível 40." ], shop["Muralha"].values_at("available", "hint")

    player.character_wins.create!(character: "yusei", wins: 1)
    assert_equal [ true, nil ], shop["Muralha"].values_at("available", "hint")
  end

  it "pacote liberado pela porcentagem de outro continua liberado quando esse outro perde cartas" do
    Pack.find_by!(name: "Pack B").update!(availability: { regra: "porcentagem_de_pacote", pacote: "Pack A", porcentagem: 50 })
    log_in(player)
    CollectionCard.add!(player, { wall.id => 1 })
    assert shop.dig("Pack B", "available")

    open_to("everyone")
    assert_equal [ true, 0 ], [ shop.dig("Pack B", "available"), data(api_collection_path).then { response.parsed_body.dig("meta", "packs").find { |pack| pack["id"] == old_pack.id }["owned"] } ]

    player.collection_cards.delete_all
    assert_equal "Tenha 50% das cartas de Pack A (você tem 0%).", shop.dig("Pack B", "hint")
  end

  it "a contagem da Ultra rara garantida segue do pacote antigo para o novo, até a primeira que sair nele" do
    open_without_ultra(old_pack, 15)
    log_in(player)
    assert_equal 5, shop.dig("Pack A", "ultra_left")

    open_to("everyone")
    assert_equal 5, shop.dig("Muralha", "ultra_left")
    open_without_ultra(new_pack, 2)
    assert_equal 3, shop.dig("Muralha", "ultra_left")
    player.pack_openings.create!(pack: new_pack, purchase_key: "saiu", position: 0, seed: 1, cards: [ { id: 1, rarity: "ultra_rare" } ])
    assert_equal 20, shop.dig("Muralha", "ultra_left")
  end

  it "missão e código que liberam o pacote antigo dizem também o nome do novo" do
    assert_equal [ "Pack A" ], Pack.opened_with([ "Pack A" ], player)

    open_to("everyone")
    assert_equal [ "Pack A", "Muralha" ], Pack.opened_with([ "Pack A" ], player)
    assert_equal [ "Pack B" ], Pack.opened_with([ "Pack B" ], player)
  end
end
