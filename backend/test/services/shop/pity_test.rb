require "test_helper"

class Shop::PityTest < ActiveSupport::TestCase
  include CatalogFixture

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "18+") }
  let(:pack_a) { Pack.find_by!(name: "Pack A") }
  let(:pack_b) { Pack.find_by!(name: "Pack B") }

  before { load_catalog }

  def open(pack, rarity, times = 1)
    times.times do
      key = "abertura-#{user.pack_openings.count}"
      user.pack_openings.create!(pack:, purchase_key: key, position: 0, seed: 1, cards: [ { id: 1, rarity: "common" }, { id: 2, rarity: } ])
    end
  end

  it "conta os pacotes de cada tipo abertos desde a última ultra rara, lendo no máximo 20" do
    open(pack_a, "ultra_rare")
    open(pack_a, "rare", 3)
    open(pack_b, "common", 25)

    assert_equal({ pack_a.id => 3, pack_b.id => 20 }, Shop::Pity.streaks(user, [ pack_a.id, pack_b.id ]))
    assert_equal({}, Shop::Pity.streaks(user, [ Pack.find_by!(name: "Flag").id ]))
  end

  it "quem acabou de tirar uma ultra rara volta a contar do zero" do
    open(pack_a, "rare", 4)
    open(pack_a, "ultra_rare")

    assert_equal({ pack_a.id => 0 }, Shop::Pity.streaks(user, [ pack_a.id ]))
  end

  it "a chance da última carta sobe do 12º pacote sem ultra rara até ser garantida no 20º" do
    assert_equal [ 0.08, 0.08 ], [ 1, 11 ].map { |streak| Shop::Pity.chance(streak, 0.08) }
    assert_in_delta 0.08 + (0.92 / 9), Shop::Pity.chance(12, 0.08), 1e-9
    assert_in_delta 0.08 + (0.92 * 5 / 9), Shop::Pity.chance(16, 0.08), 1e-9
    assert_equal [ 1.0, 1.0 ], [ 20, 25 ].map { |streak| Shop::Pity.chance(streak, 0.08) }
    assert_equal [ 20, 1, 1 ], [ 0, 19, 30 ].map { |streak| Shop::Pity.left(streak) }
  end
end
