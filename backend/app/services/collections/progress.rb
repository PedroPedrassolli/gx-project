module Collections
  class Progress
    def initialize(user)
      @user = user
      @owned_ids = user.collection_cards.select(:card_id)
      @cards = Card.shown_to(user)
      @packs = Pack.shown_to(user)
    end

    def total = progress(@cards)
    def first_pool = progress(Card.where(upcoming: false))

    def eras
      cards = @cards.group(:era).count
      owned = @cards.where(id: @owned_ids).group(:era).count
      open = DmEra.open_to?(@user)
      DmEra.eras(open).filter_map do |era|
        stored = DmEra.stored(era, open)
        { id: era, **counts(owned: owned.values_at(*stored).compact.sum, cards: cards.values_at(*stored).compact.sum) } if cards.values_at(*stored).any?
      end
    end

    def packs = pack_counts(@packs, DmEra.open_to?(@user))
    def packs_before_dm = pack_counts(@packs.where(dm_era: nil), false)

    private

    def pack_counts(packs, dm)
      cards = PackCard.on_shelf(dm).group(:pack_id).count
      owned = PackCard.on_shelf(dm).where(card_id: @owned_ids).group(:pack_id).count
      packs.order(:position, :id).ids.map { |id| { id:, **counts(owned: owned.fetch(id, 0), cards: cards.fetch(id, 0)) } }
    end

    def progress(cards) = counts(owned: cards.where(id: @owned_ids).count, cards: cards.count)

    def counts(owned:, cards:)
      { owned:, cards:, percent: cards.zero? ? 0.0 : (owned * 100.0 / cards).round(1) }
    end
  end
end
