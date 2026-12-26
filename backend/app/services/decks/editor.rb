module Decks
  class Editor
    MAX_ROWS = 200

    attr_reader :deck

    def self.merge(cards)
      cards.group_by { |row| [ integer(row[:card_id]), row[:section].to_s ] }.map do |(card_id, section), rows|
        { card_id:, section:, quantity: rows.sum { |row| integer(row[:quantity]) },
          destiny: rows.any? { |row| ActiveModel::Type::Boolean.new.cast(row[:destiny]) } }
      end
    end

    def self.integer(value) = Integer(value.to_s, 10, exception: false) || 0

    def initialize(deck)
      @deck = deck
    end

    def save(name: nil, cards: nil, sleeve: nil)
      deck.name = name unless name.nil?
      deck.sleeve = sleeve unless sleeve.nil?
      rows = cards && self.class.merge(cards)
      deck.validate
      card_errors(rows).each { |message| deck.errors.add(:cards, message) } if rows
      return false if deck.errors.any?

      Deck.transaction do
        deck.save!
        replace_cards(rows) if rows
      end
      true
    end

    private

    def replace_cards(rows)
      deck.deck_cards.delete_all
      DeckCard.insert_all!(rows.map { |row| row.merge(deck_id: deck.id) }) if rows.any?
      deck.deck_cards.reset
      deck.touch
    end

    def card_errors(rows)
      names = Card.where(id: rows.pluck(:card_id)).pluck(:id, :name).to_h
      rows.flat_map do |row|
        name = names[row[:card_id]]
        next [ "A carta #{row[:card_id]} não está no pool." ] unless name

        [ ("#{name}: a seção \"#{row[:section]}\" não existe." unless DeckCard::SECTIONS.include?(row[:section])),
          ("#{name}: de 1 a 3 cópias por seção (tem #{row[:quantity]})." unless (1..3).cover?(row[:quantity])) ].compact
      end
    end
  end
end
