module Shop
  module Draw
    module_function

    def call(by_rarity, count, rng, weights = GameSettings.rarity_weights)
      weights = weights.slice(*by_rarity.keys)
      upgraded = weights.except("common")
      Array.new(count) do |index|
        boosted = index == count - 1 && upgraded.any?
        rarity = pick(boosted ? upgraded : weights, rng)
        cards = by_rarity.fetch(rarity)
        card = { id: cards[rng.rand(cards.size)], rarity: }
        card[:rare_slot] = true if boosted
        card
      end
    end

    def pick(weights, rng)
      roll = rng.rand(weights.values.sum)
      weights.find { |_rarity, weight| (roll -= weight).negative? }.first
    end
  end
end
