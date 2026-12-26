require "test_helper"

class Decks::RecipeTest < ActiveSupport::TestCase
  include CharacterCards

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:chumley) { Characters::Roster.find("chumley") }

  before do
    load_character_cards("chumley")
    user.character_wins.create!(character: "chumley", wins: 1)
  end

  def own(name, quantity) = user.collection_cards.create!(card: Card.find_by!(name:), quantity:, obtained_at: Time.current)
  def card_id(name) = Card.find_by!(name:).id

  it "monta o deck com as cópias que o jogador tem e lista o que falta, com os pacotes onde sai" do
    own("Big Koala", 2)
    own("Master of Oz", 1)
    pack = Pack.create!(name: "Pacote dos Coalas", position: 99, price: 50, cards_per_pack: 5, source_revision: 1)
    first = Pack.create!(name: "Pacote da Selva", position: 98, price: 50, cards_per_pack: 5, source_revision: 1)
    [ pack, first ].each { |item| item.pack_cards.create!(card_id: card_id("Big Koala"), rarity: "common") }
    recipe = Decks::Recipe.new(user, chumley)

    assert recipe.save
    assert_equal "Show de Oz (Chumley)", recipe.deck.name
    rows = recipe.deck.deck_cards.map { |row| [ row.card.name, row.section, row.quantity ] }
    assert_equal [ [ "Big Koala", "main", 2 ], [ "Master of Oz", "extra", 1 ] ], rows.sort
    koala = recipe.missing.find { |item| item[:card_id] == card_id("Big Koala") }
    assert_equal [ 1, [ { id: first.id, name: "Pacote da Selva" }, { id: pack.id, name: "Pacote dos Coalas" } ] ], koala.values_at(:quantity, :packs)
    assert_equal 45 - 3, recipe.missing.sum { |item| item[:quantity] }
  end

  it "sem nenhuma carta do deck, cria o deck vazio e lista todas, até as que não saem em pacote" do
    recipe = Decks::Recipe.new(user, chumley)

    assert recipe.save
    assert_empty recipe.deck.deck_cards
    assert_equal [ 45, [] ], [ recipe.missing.sum { |item| item[:quantity] }, recipe.missing.flat_map { |item| item[:packs] } ]
  end

  it "a conferência conta as cópias que o jogador tem e lista o que falta, sem criar o deck" do
    own("Big Koala", 5)
    own("Master of Oz", 1)
    preview = Decks::Recipe.new(user, chumley).preview

    assert_equal [ 45, 4, 41 ], [ preview[:cards], preview[:owned], preview[:missing].sum { |item| item[:quantity] } ]
    refute(preview[:missing].any? { |item| item[:card_id] == card_id("Big Koala") })
    assert_equal 0, user.decks.count
  end

  it "recusa o personagem que o jogador ainda não venceu e a conta no limite de decks" do
    syrus = Decks::Recipe.new(user, Characters::Roster.find("syrus"))
    assert_equal [ "Vença Syrus para usar o deck dele como receita." ] * 2,
                 [ assert_raises(Decks::Recipe::Refused) { syrus.save }, assert_raises(Decks::Recipe::Refused) { syrus.preview } ].map(&:message)

    Deck.insert_all!(Array.new(Deck::LIMIT_PER_USER) { |index| { user_id: user.id, name: "Deck #{index}" } })
    error = assert_queries_match(/FROM "users".*FOR UPDATE/) { assert_raises(Decks::Recipe::Refused) { Decks::Recipe.new(user, chumley).save } }
    assert_equal "Você chegou ao limite de #{Deck::LIMIT_PER_USER} decks.", error.message
    assert_equal 45, Decks::Recipe.new(user, chumley).preview[:cards]
  end
end
