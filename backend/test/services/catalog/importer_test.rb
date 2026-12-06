require "test_helper"

describe Catalog::Importer do
  let(:importer) { Catalog::Importer.new(Rails.root.join("test/fixtures/files/catalogo")) }

  def card(code) = Card.find_by!(engine_code: code)
  def pack(name) = Pack.find_by!(name:)

  it "grava as cartas do pool pelo código da engine, sem as que saíram do pool" do
    importer.run

    _(Card.order(:engine_code).pluck(:engine_code, :name)).must_equal [
      [ 110, "Night Assailant" ], [ 200, "Trap Hole" ], [ 500, "Ancient Gear" ], [ 700, "Cyril" ], [ 900, "Clear Wall" ]
    ]
    _(card(900).slice(:passcode, :internal_number, :source_revision)).must_equal({ "passcode" => nil, "internal_number" => 3, "source_revision" => 3 })
  end

  it "grava o que o jogador vê de cada carta" do
    importer.run

    _(card(110).slice(:card_type, :card_attribute, :race, :monster_types, :level, :attack, :defense, :name_pt))
      .must_equal({ "card_type" => "Monster", "card_attribute" => "DARK", "race" => "Fiend",
                    "monster_types" => [ "Flip", "Effect" ], "level" => 3, "attack" => 200, "defense" => 500,
                    "name_pt" => "Assaltante Noturno" })
    _(card(200).text).must_equal "Destroy it."
    _(card(200).slice(:card_type, :property, :monster_types))
      .must_equal({ "card_type" => "Trap", "property" => "Normal", "monster_types" => [] })
  end

  it "mostra o texto da época da carta pré-errata com a nossa tradução, não o português do texto atual" do
    importer.run

    _(card(110).slice(:text, :text_pt, :text_pt_unofficial, :name_pt))
      .must_equal({ "text" => "FLIP: Destroy 1 monster.", "text_pt" => "VIRE: destrua 1 monstro.",
                    "text_pt_unofficial" => true, "name_pt" => "Assaltante Noturno" })
  end

  it "usa o português oficial e, sem ele, a nossa tradução, marcada como não oficial" do
    importer.run

    _(card(500).slice(:text_pt, :text_pt_unofficial)).must_equal({ "text_pt" => "Texto da engrenagem.", "text_pt_unofficial" => false })
    _(card(200).slice(:text_pt, :text_pt_unofficial)).must_equal({ "text_pt" => "Destrua-o.", "text_pt_unofficial" => true })
  end

  it "troca o português oficial quebrado pela nossa tradução" do
    importer.run

    _(card(700).slice(:text_pt, :text_pt_unofficial)).must_equal({ "text_pt" => "Texto impresso.", "text_pt_unofficial" => true })
  end

  it "ignora a tradução de um texto em inglês que mudou: fica o inglês até alguém traduzir de novo" do
    importer.run

    _(card(900).slice(:text_pt, :text_pt_unofficial)).must_equal({ "text_pt" => nil, "text_pt_unofficial" => false })
  end

  it "guarda a imagem: a do passcode, a da carta oficial na pré-errata, a da impressão e a da Yugipedia" do
    importer.run

    _(Card.order(:engine_code).pluck(:engine_code, :image_code)).must_equal [ [ 110, 100 ], [ 200, 200 ], [ 500, 500 ],
                                                                             [ 700, 700 ], [ 900, 900 ] ]
  end

  it "mostra os dados da carta impressa quando a carta do anime usa a oficial" do
    importer.run

    _(card(700).slice(:name, :card_type, :property, :card_attribute, :level, :text, :name_pt, :source_revision))
      .must_equal({ "name" => "Cyril", "card_type" => "Monster", "property" => nil, "card_attribute" => "LIGHT",
                    "level" => 4, "text" => "Printed text.", "name_pt" => "Cirilo", "source_revision" => 70 })
  end

  it "grava os pacotes com a disponibilidade e monta os que juntam outros" do
    importer.run

    _(pack("Pack B").slice(:position, :price, :cards_per_pack, :source_revision))
      .must_equal({ "position" => 2, "price" => 100, "cards_per_pack" => 10, "source_revision" => 11 })
    _(pack("Everything").availability).must_equal({ "regra" => "missao", "missao" => "torneio_slifer_red" })
    _(pack("Pack A").pack_cards.map { |item| [ item.card.name, item.rarity ] }.sort)
      .must_equal [ [ "Clear Wall", "rare" ], [ "Night Assailant", "ultra_rare" ] ]
    _(pack("Flag").cards.pluck(:name).sort).must_equal [ "Clear Wall", "Night Assailant" ]
    _(pack("Everything").cards.count).must_equal 4
  end

  it "grava a banlist e os grupos do conversor, pulando o que não está no pool" do
    importer.run

    _(Banlist.find_by!(name: "Padrão do jogo").entries.map { |entry| [ entry.card.name, entry.status ] })
      .must_equal [ [ "Trap Hole", "limited" ] ]
    _(ConverterGroup.find_by!(amount: 10).cards.pluck(:name).sort).must_equal [ "Ancient Gear", "Trap Hole" ]
    _(ConverterGroup.find_by!(amount: 11).cards.pluck(:engine_code)).must_equal [ 110 ]
  end

  it "a banlist deixa cada carta com as cópias que o personagem que mais a usa tem no deck" do
    Dir.mktmpdir do |dir|
      FileUtils.cp_r(Rails.root.join("test/fixtures/files/catalogo/."), dir)
      deck = ->(copies) { { "deck" => { "principal" => [ { "nome" => "Trap Hole", "quantidade" => copies } ], "extra" => [] } } }
      status = lambda do |*copies|
        File.write("#{dir}/personagens.yml", { "personagens" => copies.map(&deck) }.to_yaml)
        Catalog::Importer.new(dir).run
        Banlist.find_by!(name: "Padrão do jogo").entries.map(&:status)
      end

      assert_equal [ "limited" ], status.call(1)
      assert_equal [ "semi_limited" ], status.call(1, 2)
      assert_equal [], status.call(3)
    end
  end

  it "pode rodar de novo: mantém os ids e apaga o que saiu dos arquivos" do
    counts = importer.run
    ids = Card.order(:engine_code).pluck(:id)
    Card.create!(engine_code: 999, name: "Velha", source_revision: 1)
    Pack.create!(name: "Velho", position: 99, price: 1, cards_per_pack: 1, source_revision: 1)
    ConverterGroup.create!(amount: 50)

    _(importer.run).must_equal counts
    _(counts).must_equal({ cards: 5, packs: 4, pack_cards: 9, banlist_entries: 1, converter_cards: 3 })
    _(Card.order(:engine_code).pluck(:id)).must_equal ids
    _(ConverterGroup.exists?(amount: 50)).must_equal false
  end
end
