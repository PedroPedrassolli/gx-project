require "test_helper"

class Api::DecksControllerTest < ActionDispatch::IntegrationTest
  include StarterDeckCards

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "13-17") }
  let(:starter) { user.decks.sole }

  def card(name) = Card.find_by!(name:)
  def row(name, section = "main", quantity = 1, destiny: false) = { card_id: card(name).id, section:, quantity:, destiny: }
  def data = response.parsed_body["data"]

  def valid_everywhere
    cards = starter.deck_cards.map { |row| row.slice(:card_id, :section, :quantity, :destiny) }
    [ -> { get api_decks_path }, -> { get api_deck_path(starter) }, -> { post validate_api_decks_path, params: { cards: }, as: :json } ].map do |ask|
      ask.call
      [ data ].flatten.first["valid"]
    end
  end

  before do
    load_starter_deck_cards
    Decks::StarterDeck.give_to(user)
    post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json
  end

  it "pede login" do
    delete api_session_path
    get api_decks_path

    assert_response :unauthorized
  end

  it "lista os decks do jogador, com as cartas de cada seção, se é válido, a capa e o último duelo" do
    other = User.create!(email: "syrus@example.com", password: "duelista123", nickname: "Syrus", age_group: "13-17")
    other.decks.create!(name: "Roid")
    first = starter
    second = user.decks.create!(name: "Rascunho")
    Card.update_all("image_code = id + 1000")
    first.mark_used!
    get api_decks_path

    assert_response :success
    first.reload
    _(data).must_equal [ { "id" => first.id, "name" => "Deck inicial", "updated_at" => first.updated_at.as_json,
                           "last_used_at" => first.last_used_at.as_json, "counts" => { "main" => 40, "extra" => 0 },
                           "valid" => true, "cover" => Decks::Cover.of(first), "sleeve" => "original" },
                         { "id" => second.id, "name" => "Rascunho", "updated_at" => second.updated_at.as_json,
                           "last_used_at" => nil, "counts" => { "main" => 0, "extra" => 0 }, "valid" => false,
                           "cover" => [], "sleeve" => "original" } ]
    _(data.first["cover"].size).must_equal 3
  end

  it "com as novas eras só para admins, o deck com carta nova vale na lista e no editor do admin, e só dele" do
    GameSetting.create!(key: "new_eras", value: { access: "admins" })
    starter.deck_cards.first.card.update!(upcoming: true)
    _(valid_everywhere).must_equal [ false, false, false ]
    user.update!(role: "admin")
    _(valid_everywhere).must_equal [ true, true, true ]
  end

  it "a banlist vale na lista, no editor e na conferência sem salvar" do
    _(valid_everywhere).must_equal [ true, true, true ]
    Banlist.find_or_create_by!(name: Catalog::Importer::DEFAULT_BANLIST).entries.create!(card: starter.deck_cards.first.card, status: "forbidden")
    _(valid_everywhere).must_equal [ false, false, false ]
  end

  it "mostra o deck com as cartas, se é válido e os erros" do
    get api_deck_path(starter)

    _(data["name"]).must_equal "Deck inicial"
    _(data["cards"].size).must_equal starter.deck_cards.count
    _(data["cards"]).must_include({ "card_id" => card("D.D. Assailant").id, "section" => "main", "quantity" => 1, "destiny" => true })
    _(data["valid"]).must_equal true
    _(data["errors"]).must_be_empty
  end

  it "troca o verso do deck por uma cor ou por um personagem já vencido, e recusa o resto (GXP-284)" do
    patch api_deck_path(starter), params: { sleeve: "vermelho" }, as: :json
    assert_response :success
    _(data.values_at("sleeve", "sleeve_image")).must_equal [ "vermelho", nil ]
    _(starter.reload.sleeve).must_equal "vermelho"

    [ "personagem:chumley", "dourado", "personagem:ninguem", { a: 1 } ].each do |sleeve|
      patch api_deck_path(starter), params: { sleeve: }, as: :json
      assert_response :unprocessable_content
      _(response.parsed_body.dig("error", "fields", "sleeve")).must_equal [ "precisa ser uma das cores ou um personagem que você já venceu" ]
    end
    _(starter.reload.sleeve).must_equal "vermelho"

    user.character_wins.create!(character: "chumley", wins: 1)
    patch api_deck_path(starter), params: { sleeve: "personagem:chumley" }, as: :json
    assert_response :success
    _(data["sleeve"]).must_equal "personagem:chumley"
    signature = Card.find_by(name: Characters::Roster.find("chumley").signature)
    _([ data["sleeve_image"] ]).must_equal [ signature&.image_code ]
  end

  it "não mostra nem mexe no deck de outro jogador" do
    other = User.create!(email: "syrus@example.com", password: "duelista123", nickname: "Syrus", age_group: "13-17")
    deck = other.decks.create!(name: "Roid")

    get api_deck_path(deck)
    assert_response :not_found
    delete api_deck_path(deck)
    assert_response :not_found
    _(Deck.exists?(deck.id)).must_equal true
  end

  it "salva deck incompleto como rascunho, com os erros, e soma carta repetida na seção" do
    post api_decks_path, params: { name: "Guerreiros", cards: [ row("Armed Ninja"), row("Armed Ninja"), row("Exiled Force") ] }, as: :json

    assert_response :created
    _(data["name"]).must_equal "Guerreiros"
    _(data["cards"]).must_equal [ row("Armed Ninja", "main", 2).stringify_keys, row("Exiled Force").stringify_keys ]
    _(data["valid"]).must_equal false
    _(data["errors"]).must_equal [ "O Main Deck precisa ter de 40 a 60 cartas (tem 3).", "Armed Ninja: você tem 1 e o deck usa 2." ]
  end

  it "recusa nome vazio, seção que não existe, mais de 3 cópias numa linha e carta fora do pool" do
    cards = [ row("Armed Ninja", "side"), row("Exiled Force", "main", 2), row("Exiled Force", "main", 2),
              { card_id: 0, section: "main", quantity: 1, destiny: false } ]
    post api_decks_path, params: { name: "", cards: }, as: :json

    assert_response :unprocessable_content
    _(response.parsed_body["error"]["fields"]).must_equal({
      "name" => [ "não pode ficar em branco" ],
      "cards" => [ "Armed Ninja: a seção \"side\" não existe.", "Exiled Force: de 1 a 3 cópias por seção (tem 4).",
                   "A carta 0 não está no pool." ]
    })
    _(user.decks.count).must_equal 1
  end

  it "recusa cartas fora do formato, sem apagar as do deck" do
    [ { "0" => row("Armed Ninja") }, "Armed Ninja", [ "x", 1 ], [ row("Armed Ninja") ] * 201 ].each do |cards|
      patch api_deck_path(starter), params: { cards: }, as: :json

      assert_response :unprocessable_content
      _(response.parsed_body["error"]["fields"]).must_equal({ "cards" => [ "precisa ser uma lista de até 200 cartas" ] })
    end
    _(starter.deck_cards.sum(:quantity)).must_equal 40

    post validate_api_decks_path, params: { cards: { "a" => "b" } }, as: :json
    assert_response :unprocessable_content
  end

  it "card_id e quantidade que não são números inteiros viram erro de carta" do
    patch api_deck_path(starter), params: { cards: [ row("Armed Ninja").merge(quantity: true), row("Armed Ninja").merge(card_id: true) ] }, as: :json

    assert_response :unprocessable_content
    _(response.parsed_body["error"]["fields"]["cards"]).must_equal [ "Armed Ninja: de 1 a 3 cópias por seção (tem 0).", "A carta 0 não está no pool." ]
  end

  it "troca o nome e todas as cartas do deck" do
    patch api_deck_path(starter), params: { name: "Novo nome", cards: [ row("Armed Ninja", "main", 1, destiny: true) ] }, as: :json

    assert_response :success
    _(starter.reload.name).must_equal "Novo nome"
    _(starter.deck_cards.map { |deck_card| [ deck_card.card.name, deck_card.quantity, deck_card.destiny ] }).must_equal [ [ "Armed Ninja", 1, true ] ]
  end

  it "troca só o nome quando as cartas não vêm" do
    patch api_deck_path(starter), params: { name: "Samurais" }, as: :json

    _(starter.reload.name).must_equal "Samurais"
    _(starter.deck_cards.sum(:quantity)).must_equal 40
  end

  it "apaga o deck" do
    delete api_deck_path(starter)

    assert_response :no_content
    _(user.decks.count).must_equal 0
  end

  it "valida sem salvar" do
    cards = starter.deck_cards.map { |deck_card| deck_card.slice(:card_id, :section, :quantity, :destiny) }
    post validate_api_decks_path, params: { cards: }, as: :json

    _(data).must_equal({ "valid" => true, "errors" => [] })

    post validate_api_decks_path, params: { cards: cards.first(1) }, as: :json
    _(data["errors"]).must_equal [ "O Main Deck precisa ter de 40 a 60 cartas (tem 1)." ]
    _(user.decks.count).must_equal 1
  end

  it "monta um deck em volta de uma carta, sem criar nada" do
    post build_api_decks_path, params: { cards: [ row("Armed Ninja") ] }, as: :json

    assert_response :success
    _(data.keys).must_equal %w[cards matching weak stuck missing]
    _(data["cards"].sum { |card| card["quantity"] }).must_equal 40
    _(data["cards"].first).must_equal row("Armed Ninja").stringify_keys
    _(user.decks.count).must_equal 1
  end

  it "sem carta escolhida, ou com carta que o jogador não tem, diz o que fazer" do
    Card.create!(engine_code: 1, name: "Sangan", card_type: "Monster", source_revision: 1)
    { [] => "Escolha uma carta para montar o deck em volta dela.", [ row("Sangan") ] => "Escolha cartas que você tem." }.each do |cards, message|
      post build_api_decks_path, params: { cards: }, as: :json

      assert_response :unprocessable_content
      _(response.parsed_body["error"]["message"]).must_equal message
    end
  end

  it "para em 50 decks por conta" do
    Deck.insert_all!(49.times.map { |n| { user_id: user.id, name: "Deck #{n}" } })
    post api_decks_path, params: { name: "Mais um", cards: [] }, as: :json

    assert_response :unprocessable_content
    _(response.parsed_body["error"]["message"]).must_equal "Você chegou ao limite de 50 decks."
  end

  it "confere o limite de decks com o jogador travado, para pedidos ao mesmo tempo não passarem de 50" do
    locked = /FROM "users".*FOR UPDATE/

    assert_queries_match(locked) { post api_decks_path, params: { name: "Novo", cards: [] }, as: :json }
    assert_queries_match(locked) { post import_api_decks_path, params: { kind: "text", content: "1 Armed Ninja" }, as: :json }
  end
end
