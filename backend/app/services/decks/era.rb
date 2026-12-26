module Decks
  module Era
    DEFAULT = "gx"

    module_function

    def json(deck) = deck.deck_cards.any? ? { era: of(deck.deck_cards.map { |row| row.card.era }) } : {}

    def of(eras) = newest(eras) || DEFAULT

    def newest(eras) = eras.max_by { |era| Card::ERAS.index(era) }

    def behind(deck, rival) = [ Card::ERAS.index(rival) - Card::ERAS.index(deck), 0 ].max
  end
end
