module Shop
  module Pity
    SOFT = 12
    HARD = 20
    ULTRA = "ultra_rare"

    module_function

    def streaks(user, pack_ids)
      recent = user.pack_openings.where(pack_id: pack_ids)
                   .select("pack_id, cards, ROW_NUMBER() OVER (PARTITION BY pack_id ORDER BY id DESC) AS recency")
      PackOpening.from(recent, :pack_openings).where(recency: ..HARD).order(:pack_id, :recency).pluck(:pack_id, :cards)
                 .group_by(&:first).transform_values { |rows| rows.take_while { |_pack, cards| cards.none? { |card| card["rarity"] == ULTRA } }.size }
    end

    def chance(streak, base)
      return base if streak < SOFT

      [ base + ((1 - base) * (streak - SOFT + 1) / (HARD - SOFT + 1)), 1.0 ].min
    end

    def left(streak) = [ HARD - streak, 1 ].max
  end
end
