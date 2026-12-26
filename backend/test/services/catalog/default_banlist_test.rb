require "test_helper"

describe Catalog::DefaultBanlist do
  let(:seeds) { Rails.root.join("db/seeds/jogo") }
  let(:file) { YAML.safe_load_file(seeds.join("banlist.yml")) }
  let(:statuses) { Catalog::DefaultBanlist.new(seeds).statuses }

  def pool
    @pool ||= begin
      exceptions = GameData::Pool.exceptions(seeds)
      old = YAML.safe_load_file(seeds.join("cartas.yml")).select { |card| GameData::Pool.engine_code(card, exceptions) }
      (old + GameData::Pool.new_cards(seeds)).group_by { |card| card["nome"] }
    end
  end

  it "é a lista oficial de janeiro de 2017 inteira, e cada nome é de uma carta só do pool" do
    names = file["cartas"].pluck("nome")

    _(file["cartas"].pluck("status").tally).must_equal({ "proibida" => 56, "limitada" => 76, "semi_limitada" => 13 })
    _(names).must_equal names.uniq
    _(names.reject { |name| pool[name]&.one? }).must_be_empty
  end

  it "a carta que joga com o texto antigo segue proibida, e sai desta parte quando ganhar o texto novo" do
    old_text = YAML.safe_load_file(seeds.join("cobertura.yml"))["excecoes"].select { |card| card["motivo"] == "pre_errata" }.pluck("nome")
    official = file["cartas"].to_h { |card| card.values_at("nome", "status") }

    _(file["texto_antigo"].size).must_equal 14
    _(file["texto_antigo"].pluck("nome") - old_text).must_be_empty
    _(file["texto_antigo"].select { |card| card["status"] == official[card["nome"]] }).must_be_empty
    _(statuses.values_at("Chaos Emperor Dragon - Envoy of the End", "Ring of Destruction")).must_equal %w[proibida proibida]
  end

  it "todo deck de personagem pode ser copiado igual, com o Extra Deck, e vale na sala com banlist" do
    roster = Characters::Roster.all
    names = roster.flat_map { |character| character.deck.card_names }.uniq
    ids = names.each_with_index.to_h
    cards = names.to_h { |name| [ ids[name], Card.new(id: ids[name], name:, monster_types: pool.fetch(name).sole["tipos"].to_a) ] }
    banlist = statuses.slice(*names).to_h { |name, status| [ ids[name], Catalog::Importer::STATUSES.fetch(status) ] }

    refused = roster.to_h do |character|
      entries = { "main" => character.deck.main, "extra" => character.deck.extra }.flat_map do |section, list|
        list.map { |name, quantity| Decks::Entry.new(ids[name], section, quantity, false) }
      end
      collection = entries.to_h { |entry| [ entry.card_id, entry.quantity ] }
      [ character.id, Decks::Validator.new(entries:, cards:, banlist:, collection:).errors ]
    end

    _(refused.size).must_equal roster.size
    _(refused.reject { |_character, errors| errors.empty? }).must_be_empty
    _(banlist.size).must_be :>, 30
  end

  it "só fica mais solta que a lista na carta que algum personagem usa, e só até as cópias dele" do
    limits = Catalog::DefaultBanlist::COPIES
    most = Characters::Roster.all.flat_map { |character| character.deck.main.to_a + character.deck.extra.to_a }.group_by(&:first).transform_values { |rows| rows.map(&:last).max }
    listed = (file["cartas"] + file["texto_antigo"]).to_h { |card| card.values_at("nome", "status") }

    wrong = listed.reject { |name, status| limits.fetch(statuses[name], 3) == [ limits.fetch(status), most[name].to_i ].max }

    _(wrong).must_be_empty
    _(statuses.keys - listed.keys).must_be_empty
  end

  it "os rivais do DM soltam só duas cartas da lista" do
    listed = (file["cartas"] + file["texto_antigo"]).to_h { |card| card.values_at("nome", "status") }

    _(listed["Temple of the Kings"]).must_equal "proibida"
    _(listed["Exchange of the Spirit"]).must_equal "proibida"
    _(statuses.values_at("Temple of the Kings", "Exchange of the Spirit")).must_equal [ nil, "limitada" ]
  end
end
