module Decks
  module Snapshot
    module_function

    def of(deck)
      rows = deck.deck_cards.to_a
      engine_codes = Card.where(id: rows.map(&:card_id)).pluck(:id, :engine_code).to_h
      codes = ->(section) { rows.select { |row| row.section == section }.flat_map { |row| [ engine_codes.fetch(row.card_id) ] * row.quantity } }
      { name: deck.name, main: codes.call("main").shuffle(random: SecureRandom), extra: codes.call("extra"),
        destiny: rows.select { |row| row.section == "main" && row.destiny }.map { |row| engine_codes.fetch(row.card_id) } }
    end
  end
end
