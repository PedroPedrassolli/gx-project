require "test_helper"

class Catalog::PacksByEraTest < ActiveSupport::TestCase
  ERAS = %w[dm gx].freeze

  let(:shelf) { YAML.safe_load_file(Rails.root.join("db/seeds/jogo/pacotes_por_epoca.yml")) }
  let(:eras) { Card.pluck(:id, :era).to_h }
  let(:names) { Card.pluck(:id, :name).to_h }

  it "cada pacote só tem carta da época dele, com capa própria, e toda carta dos pacotes do jogo sai de algum" do
    Catalog::Importer.new.run
    open = Pack.on_sale.where(era: ERAS).order(:position, :id).to_h { |pack| [ pack, pack.pack_cards.pluck(:card_id) ] }

    assert_equal({ "dm" => 41, "gx" => 38 }, open.keys.map(&:era).tally)
    assert_equal [], open.flat_map { |pack, cards| cards.reject { |id| eras.fetch(id) == pack.era }.map { |id| [ pack.name, names.fetch(id) ] } }

    covers = open.to_h { |pack, cards| [ pack.name, cards.find { |id| names.fetch(id) == shelf.find { |row| row["nome"] == pack.name }["capa"] } ] }
    assert_equal [], covers.select { |_name, card_id| card_id.nil? }.keys
    assert_equal covers.values.uniq, covers.values
    assert_equal open.keys.to_h { |pack| [ pack.name, pack.cover_code ] }, covers.transform_values { |id| Card.find(id).engine_code }

    original = %w[pacotes novos_pacotes].flat_map { |file| YAML.safe_load_file(Rails.root.join("db/seeds/jogo/#{file}.yml")) }.flat_map { |pack| pack["cartas"].to_a.pluck("nome") }
    assert_equal [], Card.where(era: ERAS, name: original).where.not(id: open.values.flatten).pluck(:name)
    assert_equal [ "Ms. Dorothy's Special Pack" ], Pack.where.not(id: Pack.on_sale).pluck(:name)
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
