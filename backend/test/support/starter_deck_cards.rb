module StarterDeckCards
  include PoolCards

  def self.names = Decks::EraStarter.all.first.then { |starter| starter.main.keys + starter.extra.keys }
  def self.codes = Decks::EraStarter.all.first.main.flat_map { |name, copies| [ PoolCards.pool.fetch(name)["passcode"] ] * copies }

  def load_starter_deck_cards = add_cards(StarterDeckCards.names)
end
