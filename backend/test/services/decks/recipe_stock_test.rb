require "test_helper"

class Decks::RecipeStockTest < ActiveSupport::TestCase
  include CharacterCards

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:stock) { Decks::RecipeStock.new(user).all }

  before { %w[chumley syrus].each { |id| load_character_cards(id) } }

  def beat(id) = user.character_wins.create!(character: id, wins: 1)
  def own(name, quantity) = user.collection_cards.create!(card: Card.find_by!(name:), quantity:, obtained_at: Time.current)

  it "sem nenhuma vitória, a lista sai vazia" do
    assert_empty stock
  end

  it "conta as cartas que a pessoa tem de cada deck vencido, na ordem dos personagens, igual à conferência de um só" do
    %w[syrus chumley].each { |id| beat(id) }
    own("Big Koala", 5)
    own("Master of Oz", 1)

    order = Characters::Roster.all.map(&:id) & %w[syrus chumley]
    assert_equal order, stock.pluck(:id)
    stock.each do |item|
      preview = Decks::Recipe.new(user, Characters::Roster.find(item[:id])).preview
      assert_equal preview.slice(:cards, :owned), item.slice(:cards, :owned)
    end
    assert_equal({ id: "chumley", cards: 45, owned: 4 }, stock.find { |item| item[:id] == "chumley" })
  end

  it "faz as mesmas consultas para um deck ou para vários" do
    beat("chumley")
    beat("syrus")
    assert_queries_count(3) { Decks::RecipeStock.new(user).all }
  end
end
