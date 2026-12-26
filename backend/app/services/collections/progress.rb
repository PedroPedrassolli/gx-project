module Collections
  class Progress
    def initialize(user)
      @owned_ids = user.collection_cards.select(:card_id)
    end

    def total = progress(Card.all)
    def first_eras = progress(Card.where(era: Card::ERA_GROUPS.fetch("gx")))

    def eras
      cards = Card.group(:era).count
      owned = Card.where(id: @owned_ids).group(:era).count
      Card::ERAS.filter_map { |era| { id: era, **counts(owned: owned.fetch(era, 0), cards: cards[era]) } if cards[era] }
    end

    def packs
      cards = PackCard.group(:pack_id).count
      owned = PackCard.where(card_id: @owned_ids).group(:pack_id).count
      Pack.on_sale.order(:position, :id).ids.map { |id| { id:, **counts(owned: owned.fetch(id, 0), cards: cards.fetch(id)) } }
    end

    private

    def progress(cards) = counts(owned: cards.where(id: @owned_ids).count, cards: cards.count)

    def counts(owned:, cards:)
      { owned:, cards:, percent: cards.zero? ? 0.0 : (owned * 100.0 / cards).round(1) }
    end
  end
end
