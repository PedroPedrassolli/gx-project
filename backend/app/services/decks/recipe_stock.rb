module Decks
  class RecipeStock
    def initialize(user)
      @user = user
    end

    def all = beaten.map { |character| { id: character.id, **count(character.deck) } }

    private

    def beaten
      @beaten ||= begin
        progress = Characters::Progress.new(@user)
        Characters::Roster.all.select { |character| progress.wins(character).positive? }
      end
    end

    def count(deck)
      copies = deck.main.to_a + deck.extra.to_a
      { cards: copies.sum(&:last), owned: copies.sum { |name, quantity| [ owned.fetch(name, 0), quantity ].min } }
    end

    def owned
      @owned ||= @user.collection_cards.joins(:card).where(cards: { name: beaten.flat_map { |character| character.deck.card_names }.uniq })
                      .pluck("cards.name", :quantity).to_h
    end
  end
end
