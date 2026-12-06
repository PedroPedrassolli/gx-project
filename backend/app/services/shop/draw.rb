module Shop
  module Draw
    NEW_CARD_WEIGHT = 3

    module_function

    def call(by_rarity, count, rng, weights = GameSettings.rarity_weights, owned: Set.new)
      weights = weights.slice(*by_rarity.keys)
      upgraded = weights.except("common")
      Array.new(count) do |index|
        boosted = index == count - 1 && upgraded.any?
        rarity = pick(boosted ? upgraded : weights, rng)
        id = pick(by_rarity.fetch(rarity).to_h { |card_id| [ card_id, owned.include?(card_id) ? 1 : NEW_CARD_WEIGHT ] }, rng)
        owned << id
        card = { id:, rarity: }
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
