module Decks
  class Validator
    SIZES = { "main" => 40..60, "extra" => 0..15 }.freeze
    SECTION_NAMES = { "main" => "Main Deck", "extra" => "Extra Deck" }.freeze
    MAX_COPIES = 3
    EXTRA_DECK_TYPES = %w[Fusion Synchro Xyz].freeze

    def initialize(entries:, cards:, banlist:, collection:, max_era: nil)
      @entries = entries
      @cards = cards
      @banlist = banlist
      @collection = collection
      @max_era = max_era
    end

    def self.for(deck, **options) = build(deck.user, deck.deck_cards.to_a, **options)

    def self.build(user, entries, banlist: true, max_era: nil)
      new(entries:, max_era:, **context(user, entries.map(&:card_id), banlist:))
    end

    def self.for_decks(user, decks)
      shared = context(user, decks.flat_map { |deck| deck.deck_cards.map(&:card_id) }.uniq, banlist: true)
      decks.to_h { |deck| [ deck.id, new(entries: deck.deck_cards.to_a, **shared) ] }
    end

    def self.context(user, card_ids, banlist:)
      statuses = banlist ? BanlistEntry.joins(:banlist).where(banlists: { name: Catalog::Importer::DEFAULT_BANLIST }, card_id: card_ids) : BanlistEntry.none
      { cards: Card.where(id: card_ids).index_by(&:id), banlist: statuses.pluck(:card_id, :status).to_h,
        collection: user.collection_cards.where(card_id: card_ids).pluck(:card_id, :quantity).to_h }
    end
    private_class_method :context

    def valid? = errors.empty?

    def errors
      @errors ||= size_errors + era_errors + card_errors
    end

    private

    def size_errors
      SIZES.filter_map do |section, sizes|
        count = @entries.select { |entry| entry.section == section }.sum(&:quantity)
        next if sizes.cover?(count)

        if sizes.min.zero?
          "O #{SECTION_NAMES[section]} pode ter até #{sizes.max} cartas (tem #{count})."
        else
          "O #{SECTION_NAMES[section]} precisa ter de #{sizes.min} a #{sizes.max} cartas (tem #{count})."
        end
      end
    end

    def era_errors
      era = Era.newest(@entries.filter_map { |entry| @cards[entry.card_id]&.era })
      return [] unless @max_era && era && Era.behind(@max_era, era).positive?

      [ "O deck tem carta do #{Card::ERA_NAMES[era]}, e a sala só aceita #{"até " unless @max_era == Card::ERAS.first}o #{Card::ERA_NAMES[@max_era]}." ]
    end

    def card_errors
      rows_by_card = @entries.group_by(&:card_id)
      unknown, known = rows_by_card.keys.partition { |card_id| @cards[card_id].nil? }
      known.sort_by { |card_id| @cards[card_id].name }.flat_map { |card_id| errors_for(@cards[card_id], rows_by_card[card_id]) } +
        unknown.map { |card_id| "A carta #{card_id} não está no pool." }
    end

    def errors_for(card, rows)
      copies = rows.sum(&:quantity)
      [
        copies_error(card, copies),
        banlist_error(card, copies),
        collection_error(card, copies),
        *rows.map { |row| place_error(card, row) },
        *rows.map { |row| destiny_error(card, row) }
      ].compact
    end

    def copies_error(card, copies)
      "#{card.name}: no máximo #{MAX_COPIES} cópias somando Main e Extra (tem #{copies})." if copies > MAX_COPIES
    end

    def banlist_error(card, copies)
      case @banlist[card.id]
      when "forbidden" then "#{card.name} está proibida."
      when "limited" then "#{card.name} é limitada: no máximo 1 cópia (tem #{copies})." if copies > 1
      when "semi_limited" then "#{card.name} é semi-limitada: no máximo 2 cópias (tem #{copies})." if copies > 2
      end
    end

    def collection_error(card, copies)
      owned = @collection.fetch(card.id, 0)
      "#{card.name}: você tem #{owned} e o deck usa #{copies}." if copies > owned
    end

    def place_error(card, row)
      if card.extra_deck? && row.section == "main"
        "#{card.name} vai no Extra Deck, e não no Main."
      elsif !card.extra_deck? && row.section == "extra"
        "#{card.name} vai no Main Deck, e não no Extra."
      end
    end

    def destiny_error(card, row)
      "#{card.name} só pode ser Destiny no Main Deck." if row.destiny && row.section != "main"
    end
  end
end
