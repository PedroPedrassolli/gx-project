module StarterDeckCards
  def self.rows
    @rows ||= begin
      deck = YAML.safe_load_file(Decks::StarterDeck::FILE)
      passcodes = (deck["principal"] + deck["side"]).pluck("passcode")
      YAML.safe_load_file(Rails.root.join("db/seeds/jogo/cartas.yml"))
        .select { |card| passcodes.include?(card["passcode"]) }
        .map do |card|
          { engine_code: card["passcode"], passcode: card["passcode"], name: card["nome"], card_type: card["tipo"],
            card_attribute: card["atributo"], race: card["raca"], monster_types: card["tipos"].to_a, level: card["nivel"],
            attack: card["atk"], defense: card["def"], source_revision: card["fonte"] }
        end
    end
  end

  def load_starter_deck_cards = Card.insert_all!(StarterDeckCards.rows)
end
