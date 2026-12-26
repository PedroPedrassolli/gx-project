module Decks
  class BuildReport
    WEAK = -0.5

    def initialize(user, seeds:, picked:, theme:)
      @user = user
      @seeds = seeds
      @picked = picked
      @main = picked.reject { |traits, _copies| traits.extra? }
      @theme = theme
    end

    def to_h = { matching:, weak: weak?, stuck: stuck.map { |traits| traits.card.id }, missing: }

    private

    def matching = @picked.sum { |traits, copies| @theme.matches?(traits) ? copies : 0 }
    def weak? = @main.sum { |traits, copies| traits.quality * copies } < WEAK * @main.values.sum

    def stuck = @seeds.select { |seed| stuck?(seed) }
    def missing = Card.where(name: stuck.flat_map { |seed| absent(seed) }).order(:name).pluck(:id)

    def stuck?(seed)
      return !ExtraPicks.new(@main).possible?(seed) if seed.extra?

      seed.ritual? ? others(seed).none? { |other| seed.partner?(other) } : absent(seed).any?
    end

    def absent(seed)
      gone = seed.needed.reject { |term| others(seed).any? { |other| other.name.include?(term) } }
      seed.needs_all? || gone == seed.needed ? gone : []
    end

    def others(seed) = @main.keys - [ seed ]
  end
end
