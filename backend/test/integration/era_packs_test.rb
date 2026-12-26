require "test_helper"

class EraPacksTest < ActionDispatch::IntegrationTest
  include CatalogFixture

  let(:player) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:old_pack) { Pack.find_by!(name: "Pack A") }
  let(:new_pack) do
    Pack.create!(name: "Muralha", position: 1, price: 50, cards_per_pack: 5, availability: { regra: "nivel", nivel: 40 }, source_revision: 1,
                 era: "gx", cover_code: wall.engine_code, sources: [ "Pack A" ])
  end
  let(:wall) { Card.find_by!(name: "Clear Wall") }
  let(:trap) { Card.find_by!(name: "Trap Hole") }

  before do
    load_catalog
    old_pack.update!(era: "dm")
    old_pack.pack_cards.find_by!(card: wall).destroy!
    new_pack.pack_cards.create!(card: trap, rarity: "ultra_rare")
    new_pack.pack_cards.create!(card: wall, rarity: "common")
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

  it "cada pacote mostra só as cartas da época dele, com a capa escolhida" do
    log_in(player)

    assert_equal [ 1, 2 ], [ shop.dig("Pack A", "card_count"), shop.dig("Muralha", "card_count") ]
    assert_equal [ "dm", "gx" ], catalog.values_at("Pack A", "Muralha").pluck("era")
    assert_not_includes catalog.dig("Pack A", "card_ids"), wall.id
    assert_equal [ [ trap.id, wall.id ].sort, wall.id ], catalog["Muralha"].values_at("card_ids", "cover")
    assert_equal [ new_pack.id ], data(api_card_path(wall))["packs"].pluck("id") & [ old_pack.id, new_pack.id ]
    assert_equal({ "common" => 75, "ultra_rare" => 2 }, shop.dig("Muralha", "chances"))
  end

  it "sem capa escolhida, a capa é a da carta mais rara; e a escolhida não se repete em outro pacote" do
    new_pack.update!(cover_code: nil)

    assert_equal trap.id, catalog.dig("Muralha", "cover")
  end

  it "a compra só dá carta que está no pacote daquela época" do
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
    log_in(player)
    assert_equal [ false, "Chegue ao nível 40." ], shop["Muralha"].values_at("available", "hint")

    player.character_wins.create!(character: "yusei", wins: 1)
    assert_equal [ true, nil ], shop["Muralha"].values_at("available", "hint")
  end

  it "a dica do pacote que abre com uma parte de outro diz quanto falta" do
    Pack.find_by!(name: "Pack B").update!(availability: { regra: "porcentagem_de_pacote", pacote: "Pack A", porcentagem: 50 })
    log_in(player)

    assert_equal "Tenha 50% das cartas de Pack A (você tem 0%).", shop.dig("Pack B", "hint")
  end

  it "o pacote sem cartas saiu da loja: não aparece, não vende, e quem já abriu continua com o histórico" do
    player.pack_openings.create!(pack: old_pack, purchase_key: "antiga", position: 0, seed: 1, cards: [ { id: wall.id, rarity: "rare" } ])
    old_pack.pack_cards.destroy_all
    Catalog::Snapshot.reset!
    log_in(player)

    assert_not_includes shop.keys + catalog.keys, "Pack A"
    buy(old_pack, "compra-0001")
    assert_response :not_found
    get export_api_me_path
    assert_equal [ "Pack A" ], response.parsed_body["pack_openings"].pluck("pack")
  end

  it "a contagem da Ultra rara garantida segue do pacote antigo para o novo, até a primeira que sair nele" do
    open_without_ultra(old_pack, 15)
    log_in(player)
    assert_equal 5, shop.dig("Pack A", "ultra_left")

    assert_equal 5, shop.dig("Muralha", "ultra_left")
    open_without_ultra(new_pack, 2)
    assert_equal 3, shop.dig("Muralha", "ultra_left")
    player.pack_openings.create!(pack: new_pack, purchase_key: "saiu", position: 0, seed: 1, cards: [ { id: 1, rarity: "ultra_rare" } ])
    assert_equal 20, shop.dig("Muralha", "ultra_left")
  end

  it "missão e código que liberam o pacote antigo dizem também o nome do novo" do
    assert_equal [ "Pack A", "Muralha" ], Pack.opened_with([ "Pack A" ])
    assert_equal [ "Pack B" ], Pack.opened_with([ "Pack B" ])
  end
end
