require "test_helper"

class Api::CardsControllerTest < ActionDispatch::IntegrationTest
  include CatalogFixture

  before { load_catalog }

  def data = response.parsed_body["data"]
  def names(query = {}) = get(api_cards_path, params: query).then { data.pluck("name") }
  def card_id(code) = Card.find_by!(engine_code: code).id

  describe "GET /api/cards" do
    it "lista todas as cartas pelo nome, sem os campos vazios" do
      get api_cards_path

      assert_response :success
      _(data.pluck("name")).must_equal [ "Ancient Gear", "Clear Wall", "Cyril", "Night Assailant", "Trap Hole" ]
      _(response.parsed_body["meta"]["total"]).must_equal 5
      _(data.last).must_equal({ "id" => card_id(200), "code" => 200, "name" => "Trap Hole", "name_pt" => "Buraco Nosso", "era" => "gx", "card_type" => "Trap",
                                "property" => "Normal", "banlist" => "limited", "image" => 200 })
      _(data.find { |card| card["name"] == "Clear Wall" }).must_equal({ "id" => card_id(900), "code" => 900, "name" => "Clear Wall", "name_pt" => "Parede Translúcida", "era" => "gx",
                                                                                      "image" => 300_000_900 })
    end

    it "corta cada filtro em 100 caracteres: texto maior não acha nada e só gastaria CPU" do
      Catalog::Snapshot.any_instance.expects(:search).with { |filters| filters[:q].length == 100 && filters[:race] == "Dragon" }.returns([])
      get api_cards_path, params: { q: "a" * 5_000, race: "Dragon" }

      assert_response :success
    end

    it "busca pelo nome em inglês ou em português, sem acento e sem caixa" do
      _(names(q: "assaltante")).must_equal [ "Night Assailant" ]
      _(names(q: "NOTURNO")).must_equal [ "Night Assailant" ]
      _(names(q: "cyr")).must_equal [ "Cyril" ]
    end

    it "filtra por tipo, propriedade, atributo, raça, tipo de monstro e nível" do
      _(names(card_type: "trap")).must_equal [ "Trap Hole" ]
      _(names(property: "normal")).must_equal [ "Trap Hole" ]
      _(names(attribute: "LIGHT")).must_equal [ "Cyril" ]
      _(names(race: "fiend", monster_type: "flip", level: "3")).must_equal [ "Night Assailant" ]
      _(names(card_type: "dragão")).must_equal []
    end

    it "filtra pela faixa de ATK e DEF, deixando de fora quem não tem o valor" do
      _(names(atk_min: "100")).must_equal [ "Night Assailant" ]
      _(names(def_max: "500")).must_equal [ "Night Assailant" ]
      _(names(atk_min: "300")).must_equal []
    end

    it "filtra por pacote e mostra a raridade nele" do
      get api_cards_path, params: { pack: Pack.find_by!(name: "Pack A").id }

      _(data.map { |card| card.values_at("name", "rarity") }).must_equal [ [ "Clear Wall", "rare" ], [ "Night Assailant", "ultra_rare" ] ]
    end

    it "ordena pelo campo pedido, com quem não tem o valor no fim" do
      _(names(sort: "level", order: "desc")).must_equal [ "Cyril", "Night Assailant", "Ancient Gear", "Clear Wall", "Trap Hole" ]
      _(names(sort: "type")).must_equal [ "Cyril", "Night Assailant", "Trap Hole", "Ancient Gear", "Clear Wall" ]
    end
  end

  describe "GET /api/cards/:id" do
    it "mostra a carta inteira, com os textos, os pacotes e a fonte" do
      get api_card_path(card_id(110))

      assert_response :success
      _(data.slice("name", "passcode", "text", "banlist")).must_equal({ "name" => "Night Assailant", "passcode" => 100,
                                                                         "text" => "FLIP: Destroy 1 monster." })
      _(data["packs"].pluck("rarity").sort).must_equal %w[ultra_rare ultra_rare ultra_rare]
      _(data["source"]).must_equal "https://yugipedia.com/index.php?oldid=1"
      _(data.slice("text_pt", "text_pt_unofficial")).must_equal({ "text_pt" => "VIRE: destrua 1 monstro.", "text_pt_unofficial" => true })
    end

    it "só marca o texto em português quando a tradução não é oficial" do
      get api_card_path(card_id(500))

      _(data.slice("text_pt", "text_pt_unofficial")).must_equal({ "text_pt" => "Texto da engrenagem." })
    end

    it "responde 404 em JSON para carta que não existe" do
      get api_card_path(0)

      assert_response :not_found
      _(response.parsed_body["error"]["status"]).must_equal 404
      get api_card_path("abc")
      assert_response :not_found
    end
  end

  describe "GET /api/cards/details" do
    it "traz o detalhe de todas as cartas pelo id, sem repetir o que a lista já tem" do
      get details_api_cards_path

      assert_response :success
      _(data.keys.map(&:to_i).sort).must_equal Card.pluck(:id).sort
      night = data[card_id(110).to_s]
      _(night.slice("passcode", "text", "text_pt", "text_pt_unofficial", "source"))
        .must_equal({ "passcode" => 100, "text" => "FLIP: Destroy 1 monster.", "text_pt" => "VIRE: destrua 1 monstro.",
                      "text_pt_unofficial" => true, "source" => "https://yugipedia.com/index.php?oldid=1" })
      _(night["packs"].pluck("rarity")).must_equal %w[ultra_rare ultra_rare ultra_rare]
      _(night.keys).wont_include "name"
      _(response.parsed_body.dig("meta", "version")).must_equal Catalog::Snapshot.current.version
    end

    it "traz só os de uma época quando o pedido diz qual" do
      Card.find(card_id(110)).update!(era: "arcv")
      Catalog::Snapshot.reset!

      get details_api_cards_path(era: "arcv")
      _(data.keys).must_equal [ card_id(110).to_s ]
      get details_api_cards_path(era: "gx")
      _(data.size).must_equal Card.count - 1
      get details_api_cards_path(era: "outra")
      _(data).must_be_empty
    end

    it "fica 5 minutos no navegador como o catálogo e responde 304 quando nada mudou" do
      get details_api_cards_path
      etag = response.headers["ETag"]

      _(response.headers["Cache-Control"]).must_equal "max-age=300, public"
      get details_api_cards_path, headers: { "If-None-Match" => etag }
      assert_response :not_modified
    end
  end

  describe "cache" do
    it "fica 5 minutos no navegador, sem stale-while-revalidate, e responde 304 quando nada mudou (GXP-266)" do
      get api_cards_path, params: { q: "trap" }
      etag = response.headers["ETag"]

      _(response.headers["Cache-Control"]).must_equal "max-age=300, public"
      get api_cards_path, params: { q: "trap" }, headers: { "If-None-Match" => etag }
      assert_response :not_modified
      get api_cards_path, params: { q: "hole" }, headers: { "If-None-Match" => etag }
      assert_response :success
    end
  end
end
