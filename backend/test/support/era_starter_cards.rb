module EraStarterCards
  def load_era_starter_cards(starters = Decks::EraStarter.all) = add_cards(starters.flat_map { |starter| starter.main.keys + starter.extra.keys }.uniq)
end
