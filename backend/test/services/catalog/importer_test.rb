require "test_helper"

class Catalog::ImporterTest < ActiveSupport::TestCase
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

  it "com o novas_eras.yml, grava as cartas novas, com a era, a escala, os textos do Pêndulo e a página" do
    Dir.mktmpdir do |directory|
      FileUtils.cp_r(Rails.root.join("test/fixtures/files/catalogo/."), directory)
      File.write(File.join(directory, "novas_eras.yml"), [
        { "nome" => "Odd-Eyes", "era" => "arcv", "passcode" => 990, "tipo" => "Monster", "atributo" => "DARK", "raca" => "Dragon", "tipos" => %w[Pendulum Effect], "nivel" => 7,
          "escala" => 4, "atk" => 2500, "def" => 2000, "texto" => "Text.", "texto_pt" => "Texto.", "texto_pendulo" => "Scale.", "texto_pendulo_pt" => "Escala.", "pagina" => 33 }
      ].to_yaml)
      Catalog::Importer.new(directory).run

      _(GameData::Pool.codes(directory)).must_equal [ 110, 200, 900, 500, 700, 990 ]
    end

    _(Card.where(era: "arcv").pluck(:engine_code)).must_equal [ 990 ]
    _(card(990).slice(:era, :level, :scale, :pendulum_text, :pendulum_text_pt, :text_pt, :source_page, :source_revision, :image_code).values)
      .must_equal [ "arcv", 7, 4, "Scale.", "Escala.", "Texto.", 33, nil, 1_000_000_990 ]
    _(card(110).slice(:era, :scale, :source_page).values).must_equal [ "gx", nil, nil ]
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

  it "dá o nome em português da nossa lista à carta que veio só com o inglês" do
    importer.run

    _([ 900, 200, 110 ].map { |code| card(code).name_pt }).must_equal [ "Parede Translúcida", "Buraco Nosso", "Assaltante Noturno" ]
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

  it "guarda a imagem de cada carta: a do passcode, a da época na pré-errata, a da impressão e a da carta do anime" do
    importer.run

    _(Card.order(:engine_code).pluck(:engine_code, :image_code)).must_equal [ [ 110, 488_584_436 ], [ 200, 200 ], [ 500, 500 ],
                                                                             [ 700, 700 ], [ 900, 300_000_900 ] ]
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

  it "com o novos_pacotes.yml, grava os pacotes novos, com a era e a regra, fora dos que juntam outros" do
    Dir.mktmpdir do |directory|
      FileUtils.cp_r(Rails.root.join("test/fixtures/files/catalogo/."), directory)
      File.write(File.join(directory, "novas_eras.yml"), [ { "nome" => "Utopia", "era" => "zexal", "passcode" => 990, "tipo" => "Monster", "pagina" => 33 } ].to_yaml)
      File.write(File.join(directory, "novos_pacotes.yml"), [
        { "nome" => "Números", "ordem" => 101, "era" => "zexal", "preco" => 275, "cartas_por_pacote" => 5, "regra" => { "regra" => "vitoria", "personagem" => "yuma" },
          "cartas" => [ { "nome" => "Utopia", "passcode" => 990, "raridade" => "ultra_rara" } ] }
      ].to_yaml)
      Catalog::Importer.new(directory).run
    end

    _(Pack.where(era: "zexal").map { |item| item.slice(:name, :position, :era, :price, :availability, :source_revision) }).must_equal [
      { "name" => "Números", "position" => 101, "era" => "zexal", "price" => 275, "availability" => { "regra" => "vitoria", "personagem" => "yuma" }, "source_revision" => nil }
    ]
    _(pack("Números").pack_cards.map { |item| [ item.card.name, item.rarity ] }).must_equal [ %w[Utopia ultra_rare] ]
    _(ConverterGroupCard.joins(:card, :converter_group).where(cards: { era: "zexal" }).pluck("cards.name", "converter_groups.amount")).must_equal [ [ "Utopia", 10 ] ]
    _([ pack("Pack A").era, pack("Everything").cards.pluck(:name).include?("Utopia") ]).must_equal [ "gx", false ]
  end

  it "com o cartas_do_dm.yml, a carta da lista é do DM, e as outras seguem no GX" do
    Dir.mktmpdir do |directory|
      FileUtils.cp_r(Rails.root.join("test/fixtures/files/catalogo/."), directory)
      File.write(File.join(directory, "cartas_do_dm.yml"), [ "Clear Wall", "Carta de Fora" ].to_yaml)
      Catalog::Importer.new(directory).run
    end

    _(Card.where(era: "dm").pluck(:name)).must_equal [ "Clear Wall" ]
    _(Card.where.not(era: "dm").distinct.pluck(:era)).must_equal [ "gx" ]
  end

  it "com o pacotes_por_epoca.yml, cada pacote fica só com as cartas da época dele, e o que sai da loja continua no banco, vazio" do
    Dir.mktmpdir do |directory|
      FileUtils.cp_r(Rails.root.join("test/fixtures/files/catalogo/."), directory)
      File.write(File.join(directory, "cartas_do_dm.yml"), [ "Night Assailant", "Trap Hole" ].to_yaml)
      File.write(File.join(directory, "pacotes_por_epoca.yml"), [
        { "nome" => "Pack A", "era" => "dm", "capa" => "Night Assailant", "recebe" => [ "Pack B", "Pack A" ] },
        { "nome" => "Pack B", "era" => "dm", "sai" => true },
        { "nome" => "Muralha", "era" => "gx", "capa" => "Clear Wall", "ordem" => 1, "preco" => 50, "regra" => { "regra" => "sempre" }, "recebe" => [ "Pack A", "Everything" ] }
      ].to_yaml)
      Catalog::Importer.new(directory).run
    end
    cards = ->(name) { pack(name).pack_cards.map { |item| [ item.card.name, item.rarity ] }.sort }

    _(cards.call("Pack A")).must_equal [ [ "Night Assailant", "ultra_rare" ], [ "Trap Hole", "common" ] ]
    _(cards.call("Muralha")).must_equal [ [ "Ancient Gear", "super_rare" ], [ "Clear Wall", "rare" ] ]
    _(cards.call("Pack B")).must_be_empty
    _(Pack.on_sale.order(:position, :id).pluck(:name)).wont_include "Pack B"
    _([ "Pack A", "Muralha", "Flag" ].map { |name| pack(name).then { |item| [ item.era, item.cover_code, item.sources ] } }).must_equal [
      [ "dm", 110, [ "Pack B", "Pack A" ] ], [ "gx", Card.find_by!(name: "Clear Wall").engine_code, [ "Pack A", "Everything" ] ], [ "gx", nil, [] ]
    ]
    _(pack("Muralha").slice(:position, :price, :cards_per_pack, :availability))
      .must_equal({ "position" => 1, "price" => 50, "cards_per_pack" => 5, "availability" => { "regra" => "sempre" } })
  end

  it "grava a banlist e os grupos do conversor, pulando o que não está no pool" do
    importer.run

    _(Banlist.find_by!(name: "Padrão do jogo").entries.map { |entry| [ entry.card.name, entry.status ] })
      .must_equal [ [ "Trap Hole", "limited" ] ]
    _(ConverterGroup.find_by!(amount: 10).cards.pluck(:name).sort).must_equal [ "Ancient Gear", "Trap Hole" ]
    _(ConverterGroup.find_by!(amount: 11).cards.pluck(:engine_code)).must_equal [ 110 ]
  end

  it "a banlist acha as cartas das novas eras, e o personagem novo que usa mais cópias também afrouxa a dele" do
    Dir.mktmpdir do |dir|
      FileUtils.cp_r(Rails.root.join("test/fixtures/files/catalogo/."), dir)
      cards = %w[Utopia Raigeki].each_with_index.map { |nome, index| { "nome" => nome, "era" => "zexal", "passcode" => 990 + index, "tipo" => "Monster", "pagina" => 33 + index } }
      deck = { "principal" => [ { "nome" => "Raigeki", "quantidade" => 1 } ], "extra" => [ { "nome" => "Raigeki", "quantidade" => 1 } ] }
      { "novas_eras" => cards, "banlist" => { "fonte" => 1, "cartas" => { "Trap Hole" => "limitada", "Utopia" => "proibida", "Raigeki" => "limitada" }.map { |nome, status| { "nome" => nome, "status" => status } } },
        "novos_personagens" => { "personagens" => [ { "deck" => deck } ] } }.each { |name, data| File.write("#{dir}/#{name}.yml", data.to_yaml) }
      Catalog::Importer.new(dir).run
    end

    _(Banlist.find_by!(name: "Padrão do jogo").entries.map { |entry| [ entry.card.name, entry.status ] })
      .must_equal [ [ "Trap Hole", "limited" ], %w[Utopia forbidden], %w[Raigeki semi_limited] ]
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

  it "na banlist, a carta que joga com o texto antigo segue a situação dela, e não a da lista oficial" do
    Dir.mktmpdir do |dir|
      FileUtils.cp_r(Rails.root.join("test/fixtures/files/catalogo/."), dir)
      File.write("#{dir}/banlist.yml", { "fonte" => 1, "cartas" => [ { "nome" => "Trap Hole", "status" => "limitada" } ],
                                         "texto_antigo" => [ { "nome" => "Trap Hole", "status" => "proibida" }, { "nome" => "Cyril", "status" => "proibida" } ] }.to_yaml)
      Catalog::Importer.new(dir).run
    end

    _(Banlist.find_by!(name: "Padrão do jogo").entries.to_h { |entry| [ entry.card.name, entry.status ] })
      .must_equal({ "Trap Hole" => "forbidden", "Cyril" => "forbidden" })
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
