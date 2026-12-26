require "test_helper"

class Api::PacksControllerTest < ActionDispatch::IntegrationTest
  include CatalogFixture

  before { load_catalog }

  describe "GET /api/packs" do
    it "lista os pacotes na ordem da loja, com quantas cartas têm e sem a regra de liberação" do
      Pack.create!(name: "Primeiro", position: -1, price: 50, cards_per_pack: 5, source_revision: 1).pack_cards.create!(card: Card.first, rarity: "common")
      get api_packs_path

      assert_response :success
      packs = response.parsed_body["data"]
      _(packs.pluck("name")).must_equal [ "Primeiro", "Pack A", "Pack B", "Flag", "Everything" ]
      _(packs[2].slice("price", "cards_per_pack", "card_count")).must_equal({ "price" => 100, "cards_per_pack" => 10, "card_count" => 1 })
      _(packs.map { |pack| pack["card_ids"].size }).must_equal(packs.pluck("card_count"))
      _(packs[2]["card_ids"]).must_equal PackCard.where(pack_id: packs[2]["id"]).pluck(:card_id)
      _(packs.flat_map(&:keys).uniq).wont_include "availability"
      _(response.headers["Cache-Control"]).must_equal "max-age=300, public"
    end

    it "diz a época de cada pacote" do
      Pack.find_by!(name: "Pack B").update!(era: "5ds")
      get api_packs_path

      _(response.parsed_body["data"].pluck("era")).must_equal %w[gx 5ds gx gx]
    end

    it "cada pacote tem a capa da loja: a carta mais rara que tem imagem, sem repetir a de outro" do
      ids = Card.where(name: [ "Night Assailant", "Trap Hole", "Ancient Gear" ]).where.not(image_code: nil).pluck(:name, :id).to_h
      Card.find_by!(name: "Clear Wall").update!(image_code: nil)
      Catalog::Snapshot.reset!
      get api_packs_path
      _(response.parsed_body["data"].pluck("cover")).must_equal [ ids["Night Assailant"], ids["Trap Hole"], ids["Night Assailant"], ids["Ancient Gear"] ]
      images = Card.where(id: ids.values).pluck(:id, :image_code).to_h
      _(response.parsed_body["data"].pluck("cover_image")).must_equal(
        [ images[ids["Night Assailant"]], images[ids["Trap Hole"]], images[ids["Night Assailant"]], images[ids["Ancient Gear"]] ]
      )

      Card.find(ids["Night Assailant"]).update!(image_code: nil)
      Catalog::Snapshot.reset!
      get api_packs_path
      _(response.parsed_body["data"].pluck("cover")).must_equal [ nil, ids["Trap Hole"], nil, ids["Ancient Gear"] ]
      _(response.parsed_body["data"].pluck("cover_image")).must_equal [ nil, images[ids["Trap Hole"]], nil, images[ids["Ancient Gear"]] ]
    end

    it "responde 304, sem corpo, quando o navegador já tem a versão atual" do
      get api_packs_path
      get api_packs_path, headers: { "If-None-Match" => response.headers["ETag"] }

      assert_response :not_modified
      _(response.body).must_be_empty
    end
  end
end
