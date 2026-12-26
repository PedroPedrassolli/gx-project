require "test_helper"

class Api::DeckFilesTest < ActionDispatch::IntegrationTest
  include StarterDeckCards

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "13-17") }
  let(:starter) { user.decks.sole }

  def card(name) = Card.find_by!(name:)
  def data = response.parsed_body["data"]
  def import(content, kind:, name: "Importado") = post(import_api_decks_path, params: { name:, kind:, content: }, as: :json)
  def rows(deck) = deck.deck_cards.order(:id).map { |row| [ row.card.name, row.section, row.quantity, row.destiny ] }

  before do
    load_starter_deck_cards
    Decks::EraStarter.give_first(user)
    post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json
  end

  it "importa .ydk: pula carta fora do pool e corta em 3 cópias, avisando; o Side fica de fora" do
    kuriboh = card("Kuriboh").passcode
    import "#main\n#{kuriboh}\n#{kuriboh}\n#{kuriboh}\n#{kuriboh}\n12345\n!side\n#{card("Trap Hole").passcode}\n99999\n", kind: "ydk"

    assert_response :created
    _(rows(user.decks.find(data["id"]))).must_equal [ [ "Kuriboh", "main", 3, false ] ]
    _(response.parsed_body["meta"]["warnings"]).must_equal [ "O Side Deck do arquivo ficou de fora: aqui o deck tem só Main e Extra.",
                                                             "O código 12345 não está no pool.",
                                                             "Kuriboh: o arquivo tinha 4 cópias; ficaram 3." ]
    _(data["valid"]).must_equal false
  end

  describe "Main ou Extra" do
    let(:extra) do
      { "Herói Alado" => %w[Fusion], "Dragão Estelar" => %w[Synchro Effect], "Utopia" => %w[Xyz Effect], "Dragão Rúnico" => %w[Fusion Pendulum Effect] }
        .each_with_index.map { |(name, monster_types), index| Card.create!(name:, passcode: 700_000_001 + index, engine_code: 700_000_001 + index, card_type: "Monster", monster_types:) }
    end
    let(:pendulum) { Card.create!(name: "Mago do Pêndulo", passcode: 700_000_010, engine_code: 700_000_010, card_type: "Monster", monster_types: %w[Pendulum Effect]) }
    let(:kuriboh) { card("Kuriboh") }
    let(:expected) { [ [ "Kuriboh", "main", 1, false ], [ "Mago do Pêndulo", "main", 1, false ], *extra.map { |row| [ row.name, "extra", 1, false ] } ] }

    def imported = rows(user.decks.find(data["id"]))

    it "decide pelo tipo da carta quando o arquivo não separa as seções" do
      import [ kuriboh, pendulum, *extra ].map { |row| "1 #{row.name}" }.join("\n"), kind: "text"
      _(imported).must_equal expected
      _(response.parsed_body["meta"]["warnings"]).must_be_empty

      import [ kuriboh, pendulum, *extra ].map(&:passcode).join("\n"), kind: "ydk"
      _(imported).must_equal expected
    end

    it "corrige a carta que veio na seção errada" do
      import "Main Deck\n#{extra.map { |row| "1 #{row.name}" }.join("\n")}\nExtra Deck\n1 Kuriboh\n1 #{pendulum.name}\n", kind: "text"
      _(imported.sort).must_equal expected.sort

      import "#main\n#{extra.map(&:passcode).join("\n")}\n#extra\n#{kuriboh.passcode}\n#{pendulum.passcode}\n", kind: "ydk"
      _(imported.sort).must_equal expected.sort
    end

    it "soma as cópias da mesma carta espalhadas pelas duas seções" do
      code = extra.first.passcode
      import "#main\n#{code}\n#{code}\n#extra\n#{code}\n#{code}\n", kind: "ydk"

      _(imported).must_equal [ [ "Herói Alado", "extra", 3, false ] ]
      _(response.parsed_body["meta"]["warnings"]).must_equal [ "Herói Alado: o arquivo tinha 4 cópias; ficaram 3." ]
    end
  end

  it "importa a carta pelo código impresso e pelo da engine, que mudam em algumas" do
    kuriboh = card("Kuriboh").tap { |row| row.update!(engine_code: 511_000_000) }
    import "#main\n#{kuriboh.passcode}\n#{kuriboh.engine_code}\n", kind: "ydk"

    assert_response :created
    _(rows(user.decks.find(data["id"]))).must_equal [ [ "Kuriboh", "main", 2, false ] ]
    _(response.parsed_body["meta"]["warnings"]).must_be_empty
  end

  it "importa a arte alternativa como a carta original, somando as cópias das duas" do
    raigeki, other_raigeki = 12_580_477, 12_580_478
    Card.create!(name: "Raigeki", passcode: raigeki, engine_code: raigeki, card_type: "Spell")
    import "#main\n#{raigeki}\n#{other_raigeki}\n", kind: "ydk"

    assert_response :created
    _(rows(user.decks.find(data["id"]))).must_equal [ [ "Raigeki", "main", 2, false ] ]
    _(response.parsed_body["meta"]["warnings"]).must_be_empty
  end

  it "importa texto com nome em português ou inglês, sem diferenciar maiúsculas" do
    card("Kuriboh").update!(name_pt: "Bolinha Peluda")
    import "Main Deck\n2 BOLINHA PELUDA\n1 dark hole (Destiny)\nSó texto\n1 Carta Inventada\nSide Deck\n1 Trap Hole\n", kind: "text", name: ""

    assert_response :created
    _(data["name"]).must_equal "Deck importado"
    _(rows(user.decks.find(data["id"]))).must_equal [ [ "Kuriboh", "main", 2, false ], [ "Dark Hole", "main", 1, true ] ]
    _(response.parsed_body["meta"]["warnings"]).must_equal [ "Linha 4: não entendi \"Só texto\".",
                                                             "O Side Deck do arquivo ficou de fora: aqui o deck tem só Main e Extra.",
                                                             "\"Carta Inventada\" não está no pool." ]
  end

  it "não cria deck quando nada do arquivo está no pool, nem com formato desconhecido" do
    import "#main\n12345\n", kind: "ydk"
    assert_response :unprocessable_content
    _(response.parsed_body["error"]["message"]).must_equal "Nenhuma carta do arquivo está no pool."

    import "qualquer coisa", kind: "pdf"
    _(response.parsed_body["error"]["message"]).must_equal "Formato desconhecido: use ydk ou text."
    _(user.decks.count).must_equal 1
  end

  it "arquivo hostil: linha gigante, lixo e código repetido viram avisos curtos, no máximo 20" do
    import "3 Kuriboh\n1 #{"A" * 40_000}\n#{"?" * 9_000}\n", kind: "text", name: "\u202ENinja\u200B\u0007"
    assert_response :created
    _(response.parsed_body["meta"]["warnings"]).must_equal [ "Linha 3: não entendi \"#{"?" * 57}...\".",
                                                             "\"#{"A" * 57}...\" não está no pool." ]
    _(data["name"]).must_equal "Ninja"

    import "3 Kuriboh\n#{"?\n" * 30}", kind: "text"
    warnings = response.parsed_body["meta"]["warnings"]
    _([ warnings.size, warnings.first, warnings.last ]).must_equal [ 21, "Linha 2: não entendi \"?\".", "E mais 10 avisos." ]

    import "3 Kuriboh\n#{"?\n" * 20}", kind: "text"
    _(response.parsed_body["meta"]["warnings"].last).must_equal "Linha 21: não entendi \"?\"."

    import "#main\n#{"#{card("Kuriboh").passcode}\n" * 5_000}", kind: "ydk"
    assert_response :created
    _(response.parsed_body["meta"]["warnings"]).must_equal [ "Kuriboh: o arquivo tinha 5000 cópias; ficaram 3." ]

    import "\u0001\u00FF\uFFFD" * 2_000, kind: "ydk"
    assert_response :unprocessable_content
    _(response.parsed_body["error"]["message"]).must_equal "Nenhuma carta do arquivo está no pool."
  end

  it "recusa arquivo maior que 50 KB" do
    import "#main\n#{"1234567\n" * 7_000}", kind: "ydk"

    assert_response :unprocessable_content
    _(response.parsed_body["error"]["message"]).must_equal "Arquivo grande demais: o limite é 50 KB."
  end

  it "respeita o limite de decks ao importar" do
    Deck.insert_all!(49.times.map { |n| { user_id: user.id, name: "Deck #{n}" } })
    import "1 Kuriboh", kind: "text"

    _(response.parsed_body["error"]["message"]).must_equal "Você chegou ao limite de 50 decks."
  end

  it "exporta .ydk, com os códigos de cada cópia" do
    get export_api_deck_path(starter, format: :ydk)

    assert_response :success
    _(response.headers["Content-Disposition"]).must_include "filename=\"Mago e Cavaleiro.ydk\""
    _(response.body.lines.first(2)).must_equal [ "#created by Duel Project\n", "#main\n" ]
    _(response.body.lines.count { |line| line.match?(/\A\d+\n\z/) }).must_equal 42
    _(Decks::Ydk.parse(response.body).sum { |row| row[:quantity] }).must_equal 42
  end

  it "exporta texto, com as Destiny marcadas, e o import lê de volta igual" do
    get export_api_deck_path(starter, format: :txt)

    _(response.headers["Content-Disposition"]).must_include "filename=\"Mago e Cavaleiro.txt\""
    _(response.body).must_include "1 Dark Hole (Destiny)\n"

    import response.body, kind: "text"
    _(rows(user.decks.find(data["id"]))).must_equal rows(starter)
  end

  it "não exporta em formato desconhecido" do
    get export_api_deck_path(starter, format: :pdf)

    assert_response :not_found
  end
end
