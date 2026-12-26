module Decks
  class Combination
    LOSS = { "Monster" => 1, "Spell" => 4, "Trap" => 4 }.freeze
    STUCK = 4
    CHOSEN = 3

    attr_reader :deck

    def initialize(points, seeds: [], bases: [], extras: {}, pendulum: nil, plans: [])
      @points = points
      @seeds = seeds
      @bases = bases
      shared = extras.keys.index_by(&:summoning).transform_values { |traits| Plan.new(traits.parts.choices, owner: traits) }
      @extras = extras.keys.index_with { |traits| shared.fetch(traits.summoning) }
      @fusions = extras.keys.select(&:needs_fusion_spell?).index_with { |traits| Plan.new(traits.parts.without_spell, owner: traits) }
      @plans = extras.select { |_traits, worth| worth.positive? }.transform_keys { |traits| @extras[traits] }.merge([ pendulum, *plans ].compact.index_with(&:worth))
      @pendulum = pendulum
      @wishes = points.keys.index_with { |traits| wish(traits) }.compact
      @deck = {}
    end

    def add(traits, copies)
      @deck[traits] = @deck.fetch(traits, 0) + copies
      @deck.delete(traits) if @deck[traits].zero?
      all.each { |wish| wish.add(traits, copies) }
    end

    def total = @deck.sum { |traits, copies| copies * value(traits) } + @plans.sum { |wish, worth| worth * wish.chance }
    def chance(traits) = @wishes[traits]&.chance || 1

    def named?(traits) = @deck.keys.filter_map { |other| @wishes[other] }.any? { |wish| wish.met(traits).any?(&:exact?) }

    def wanted?(traits)
      @pendulum&.scale?(traits) || named?(traits) ||
        @extras.values.uniq.any? { |wish| wish.likely? && wish.met(traits).any?(&:specific?) }
    end

    def best(cards, worth:) = gains(cards).select { |_traits, gain| gain >= worth }.max_by(2) { |traits, gain| [ gain, traits.name ] }

    def gains(cards)
      wishing = @deck.filter_map { |traits, copies| [ @wishes[traits], copies * loss(traits) ] if @wishes[traits] } + @plans.to_a
      cards.index_with { |traits| value(traits) + wishing.sum { |wish, points| points * wish.gain(traits) } }
    end

    private

    def all = @all ||= (@wishes.values + @extras.values + @fusions.values + @plans.keys).uniq

    def wish(traits)
      choices = traits.purpose.choices.map { |requests| requests.reject { |request| @bases.any? { |base| request.met_by?(base) } } }
      Wish.new(choices, owner: traits, easy: traits.from_deck ? choices.flatten : for_seeds(choices), extras: helped_by(traits)) if choices.all?(&:any?)
    end

    def helped_by(traits) = traits.fusion_spell? ? @fusions.select { |fusion, _plan| fusion.parts.fused_by?(traits) } : @extras

    def for_seeds(choices) = choices.flatten.select { |request| request.exact? && @seeds.any? { |seed| request.met_by?(seed) } }

    def value(traits) = @points.fetch(traits) - (loss(traits) * (1 - chance(traits)))
    def loss(traits)
      return LOSS.fetch(traits.kind) if traits.purpose.gates.empty?

      @seeds.include?(traits) ? STUCK * CHOSEN : STUCK
    end
  end
end
