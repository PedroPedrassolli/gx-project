module Decks
  class Stock
    LIMITS = { "forbidden" => 0, "limited" => 1, "semi_limited" => 2 }.freeze

    def initialize(user)
      @copies = {}
      @owned = user.collection_cards.pluck(:card_id, :quantity).to_h
      @banlist = BanlistEntry.joins(:banlist).where(banlists: { name: Catalog::Importer::DEFAULT_BANLIST }).pluck(:card_id, :status).to_h
      @cards = Traits.of(Card.shown_to(user).where(id: @owned.keys).order(:id)).index_by { |traits| traits.card.id }
    end

    def find(card_id) = @cards[card_id]
    def playable = @playable ||= @cards.values.select { |traits| copies(traits).positive? }

    def copies(traits)
      @copies[traits] ||= [ @owned.fetch(traits.card.id), LIMITS.fetch(@banlist[traits.card.id], Validator::MAX_COPIES) ].min
    end
  end
end
