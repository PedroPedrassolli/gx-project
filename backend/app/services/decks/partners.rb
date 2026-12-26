module Decks
  class Partners
    CHOICES = 40
    SCALES = 1
    RITUALS = 2
    XYZ_MATERIALS = 3

    def initialize(seeds, stock, ready, points)
      @seeds = seeds
      @main = stock.reject(&:extra?)
      @ready = ready
      @points = points
    end

    def to_a = (summoners + demands + fusion_materials + rituals + winning_set + synchro_pieces + xyz_materials + scales).uniq

    def fusion_spells(fusions)
      useful = @main.select { |spell| spell.fusion_spell? && spell.card.text.match?(Materials::FROM_HAND) && fusions.any? { |fusion| spell.fuses?(fusion) } }
      useful.sort_by do |spell|
        [ spell.card.property == "Normal" ? 0 : 1, spell.fuses.names.any? ? 0 : 1, -@ready.share(spell.name), spell.name ]
      end
    end

    private

    def winning_set
      heads = @main.select { |traits| @seeds.any? { |seed| traits.wins_with?(seed) || (seed == traits && @main.any? { |other| seed.wins_with?(other) }) } }
      heads + @main.select { |traits| heads.any? { |head| head.wins_with?(traits) } }
    end

    def summoners
      cards = @main.select { |traits| @seeds.any? { |seed| seed.summoned_by == traits.name } }
      cards + @main.select { |traits| @seeds.exclude?(traits) && cards.any? { |card| card.names?(traits) } }
    end

    def demands
      return [] if @seeds.reject(&:extra?).many?

      gates = @seeds.reject(&:extra?).flat_map { |seed| seed.purpose.gates }.reject { |gate| gate.extra? || @seeds.any? { |seed| seed.extra? && gate.met_by?(seed) } }
      gates.flat_map { |gate| best(@main.select { |traits| @seeds.exclude?(traits) && gate.met_by?(traits) && at_home?(traits, gate) }).first(gate.amount) }
    end

    def at_home?(traits, gate) = gate.specific? || traits.monster? || traits.quoted.empty? || @seeds.any? { |seed| traits.mentions?(seed) }

    def rituals = @seeds.select(&:ritual?).flat_map { |seed| best(@main.select { |other| seed.partner?(other) }).first(RITUALS) }

    def fusion_materials
      recipes = extra_seeds("Fusion").map(&:parts).select { |materials| materials.in?(monsters) }
      recipes.flat_map { |materials| materials.pieces(monsters).flat_map { |amount, choices| best(choices).first(amount) } }
    end

    def xyz_materials
      extra_seeds("Xyz").flat_map do |seed|
        best(monsters.select { |traits| traits.card.level == seed.card.level && seed.parts.accepts?(traits) }).first(XYZ_MATERIALS)
      end
    end

    def synchro_pieces
      extra_seeds("Synchro").flat_map do |seed|
        tuners, others = [ :tuner?, :other? ].map { |piece| best(monsters.select { |traits| seed.parts.public_send(piece, traits) }).first(CHOICES) }
        pairs = tuners.product(others).select { |tuner, other| tuner.card.level + other.card.level == seed.card.level }
        pairs.max_by { |pair| pair.sum { |traits| worth(traits) } }.to_a
      end
    end

    def scales
      @seeds.select(&:scale).flat_map do |seed|
        best(@main.select { |other| seed.other_scale?(other) }).first(SCALES)
      end
    end

    def extra_seeds(type) = @seeds.select { |seed| seed.type?(type) }
    def monsters = @monsters ||= @main.select(&:monster?)
    def best(cards) = cards.sort_by { |traits| [ -worth(traits), traits.name ] }
    def worth(traits) = @points.of(traits) - (traits.needs_all? ? Combination::STUCK : 0)
  end
end
