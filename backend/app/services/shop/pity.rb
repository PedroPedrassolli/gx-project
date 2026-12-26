module Shop
  module Pity
    SOFT = 12
    HARD = 20
    ULTRA = "ultra_rare"

    module_function

    def streaks(user, pack_ids)
      sources = sources(user, pack_ids)
      opened = openings(user, pack_ids | sources.values.flatten)
      pack_ids.filter_map { |id|
        own = opened.fetch(id, [])
        before = own.include?(true) ? 0 : sources.fetch(id, []).map { |source| since_ultra(opened.fetch(source, [])) }.max.to_i
        streak = since_ultra(own) + before
        [ id, streak ] if own.present? || streak.positive?
      }.to_h
    end

    def openings(user, pack_ids)
      recent = user.pack_openings.where(pack_id: pack_ids)
                   .select("pack_id, cards, ROW_NUMBER() OVER (PARTITION BY pack_id ORDER BY id DESC) AS recency")
      PackOpening.from(recent, :pack_openings).where(recency: ..HARD).order(:pack_id, :recency).pluck(:pack_id, :cards)
                 .group_by(&:first).transform_values { |rows| rows.map { |_pack, cards| cards.any? { |card| card["rarity"] == ULTRA } } }
    end

    def since_ultra(opened) = opened.index(true) || opened.size

    def sources(user, pack_ids)
      names = Pack.dm_sources(user)
      return {} if names.empty?

      ids = Pack.pluck(:name, :id).to_h
      names.transform_keys { |name| ids.fetch(name) }.slice(*pack_ids).transform_values { |list| ids.values_at(*list).compact }
    end

    def chance(streak, base)
      return base if streak < SOFT

      [ base + ((1 - base) * (streak - SOFT + 1) / (HARD - SOFT + 1)), 1.0 ].min
    end

    def left(streak) = [ HARD - streak, 1 ].max
  end
end
