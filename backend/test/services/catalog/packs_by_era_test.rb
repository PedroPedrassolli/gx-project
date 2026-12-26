require "test_helper"

class Catalog::PacksByEraTest < ActiveSupport::TestCase
  ERAS = %w[dm gx].freeze

  let(:shelf) { YAML.safe_load_file(Rails.root.join("db/seeds/jogo/pacotes_por_epoca.yml")) }
  let(:eras) { Card.pluck(:id, :era).to_h }
  let(:names) { Card.pluck(:id, :name).to_h }

  def packs(dm) = Pack.on_shelf(dm).where(era: ERAS).order(:position, :id).to_h { |pack| [ pack, pack.pack_cards.on_shelf(dm).pluck(:card_id, :rarity).to_h ] }

  def heirs(open, pack) = open.select { |other, _cards| other == pack || other.dm_sources.include?(pack.name) }

  def chance(pack, cards, card_id)
    sizes = cards.values.tally
    weights = GameSettings.rarity_weights.slice(*sizes.keys)
    upgraded = weights.except("common")
    odds = ->(pool) { pool.fetch(cards.fetch(card_id), 0).fdiv(pool.values.sum) / sizes.fetch(cards.fetch(card_id)) }
    last = upgraded.any? ? odds.call(upgraded) : odds.call(weights)
    (1 - (((1 - odds.call(weights))**(pack.cards_per_pack - 1)) * (1 - last))) / pack.price
  end

  it "com a era DM aberta, cada pacote só tem carta da época dele, com capa própria, e ninguém perde carta, pacote liberado nem chance" do
    Catalog::Importer.new.run
    closed, open = packs(false), packs(true)

    assert_equal [ 50, { "dm" => 41, "gx" => 38 } ], [ closed.size, open.keys.map(&:era).tally ]
    assert_equal [], open.flat_map { |pack, cards| cards.keys.reject { |id| eras.fetch(id) == pack.era }.map { |id| [ pack.name, names.fetch(id) ] } }

    covers = open.to_h { |pack, cards| [ pack.name, cards.keys.find { |id| names.fetch(id) == shelf.find { |row| row["nome"] == pack.name }["capa"] } ] }
    assert_equal [], covers.select { |_name, card_id| card_id.nil? }.keys
    assert_equal covers.values.uniq, covers.values
    assert_equal open.keys.to_h { |pack| [ pack.name, pack.dm_cover ] }, covers.transform_values { |id| Card.find(id).engine_code }

    worse = closed.flat_map do |pack, cards|
      heirs = heirs(open, pack)
      cards.keys.reject do |id|
        now = heirs.filter_map { |other, list| chance(other, list, id) if list.key?(id) }.max
        now && now >= chance(pack, cards, id) * 0.999
      end.map { |id| [ pack.name, names.fetch(id) ] }
    end
    assert_equal [], worse
  end

  it "todo pacote do DM e do GX está no arquivo, e o novo tem nome, preço, lugar, regra e de onde vieram as cartas" do
    old = YAML.safe_load_file(Rails.root.join("db/seeds/jogo/pacotes.yml")).pluck("nome") + YAML.safe_load_file(Rails.root.join("db/seeds/jogo/novos_pacotes.yml")).select { |pack| pack["era"] == "gx" }.pluck("nome")
    others = YAML.safe_load_file(Rails.root.join("db/seeds/jogo/novos_pacotes.yml")).pluck("nome") - old
    added = shelf.reject { |row| old.include?(row["nome"]) }

    assert_equal [], old - shelf.pluck("nome")
    assert_equal [], added.pluck("nome") & (others + old.map { |name| Pack.title(name) })
    assert_equal [], added.reject { |row| row.values_at("era", "capa", "ordem", "preco", "regra", "recebe").all? }.pluck("nome")
    assert_equal [], shelf.flat_map { |row| row["recebe"].to_a } - old
    assert_equal shelf.pluck("nome").uniq, shelf.pluck("nome")
  end
end
