module Decks
  class Composition
    SIZE = AutoBuild::SIZE
    ROOMS = { card?: SIZE, monster?: 28, support?: 20, ritual_monster?: 6, tuner?: 8, tribute?: 8, field?: 2, equip?: 3, trap?: 12 }.freeze
    PENDULUM_ROOMS = ROOMS.merge(monster?: 30, support?: 18, tribute?: 4, trap?: 8).freeze
    MORE_PENDULUMS = { monster?: 32 }.freeze
    ANYTHING = ROOMS.slice(:card?).freeze
    MOST_TRIBUTES = 10
    SUMMONERS = 5
    USEFUL = 0
    FUSION_SPELLS = 2
    POOL = 90
    PULL = 5
    ROUNDS = 4
    LIKELY = 0.3
    NEEDED = 3

    attr_reader :theme

    def initialize(seeds, theme, stock, ready)
      @seeds = seeds
      @theme = theme
      @stock = stock
      @ready = ready
      @points = Points.new(theme)
      @kinds = Hash.new { |kinds, traits| kinds[traits] = ROOMS.keys.select { |kind| traits.public_send(kind) } }
      compose
    end

    def total = @main.total
    def cards = @cards ||= @main.deck.merge(extra)

    private

    def compose
      plan_again if pendulum?
      @main = Combination.new(pool.index_with { |traits| @points.of(traits) }, seeds: @seeds.keys, bases: @theme.bases, extras: extra_plan.worth, pendulum: extra_plan.pendulum, plans:)
      @rooms = pendulum? ? PENDULUM_ROOMS : ROOMS
      @least = pendulum? ? USEFUL : -Float::INFINITY
      @left_out = []
      start.each { |traits, copies| @main.add(traits, copies) }
      extra_plan.pendulum.core.each { |traits, copies| @main.add(traits, room_for(traits, copies)) } if pendulum?
      fill
      while (useless = idle).any?
        @left_out += useless
        useless.each { |traits| @main.add(traits, -@main.deck[traits]) }
        fill
      end
      @left_out = []
      complete(ANYTHING)
    end

    def plan_again
      @points = Points.new(@theme, pendulum: true)
      @pool = @start = @fixed = @partners = @extra_plan = @needed = nil
    end

    def fill
      complete(@rooms, worth: @least)
      ROUNDS.times { break unless improve }
      complete(@rooms.merge(MORE_PENDULUMS), worth: @least) if pendulum?
      complete(ANYTHING)
    end

    def idle = (@main.deck.keys - fixed.keys).select { |traits| idle?(traits) }

    def idle?(traits)
      return @main.deck.keys.none? { |other| traits.partner?(other) } if traits.ritual?
      return true if astray?(traits) || outnumbered?(traits)
      return false if (@main.chance(traits) >= LIKELY && !alone?(traits)) || (traits.monster? && @main.named?(traits))

      return true if traits.support? || traits.purpose.gates.any?

      !@main.wanted?(traits) && !(traits.fighter? && @main.chance(traits).positive?)
    end

    def astray?(traits) = traits.support? && traits.quoted.any? && !Staples.points.key?(traits.name) && ours.none? { |other| other != traits && traits.mentions?(other) }
    def outnumbered?(traits) = @main.deck.sum { |other, copies| traits.dies_beside?(other) ? copies : 0 } > @main.deck.sum { |other, copies| other.monster? ? copies : 0 } / 2
    def ours = (@main.deck.keys + invocable).select { |traits| @theme.ours?(traits) }
    def invocable = @invocable ||= @theme.candidates.select(&:extra?)

    def pendulum? = extra_plan.pendulum&.enough?

    def plans
      return [ Shape.new(@theme) ] unless pendulum?

      @theme.families.many? ? @theme.families.map { |code| FamilyPlan.new(code) } : []
    end

    def alone?(traits) = traits.purpose.calls_itself? && @main.deck[traits] == 1

    def fixed
      @fixed ||= @seeds.reject { |traits, _copies| traits.extra? }.tap do |fixed|
        wanted = @seeds.one? ? @seeds.keys.reject(&:extra?) + partners.to_a : partners.to_a
        wanted.each { |traits| put(fixed, traits, Validator::MAX_COPIES) }
        put_fusion_spells(fixed, possible_seeds)
      end
    end

    def start = @start ||= fixed.dup.tap { |start| put_fusion_spells(start, family_fusions) }
    def room_for(traits, copies) = [ copies - @main.deck.fetch(traits, 0), SIZE - @main.deck.values.sum ].min.clamp(0, copies)

    def put(deck, traits, most)
      copies = [ [ @stock.copies(traits), most ].min - deck.fetch(traits, 0), SIZE - deck.values.sum ].min
      deck[traits] = deck.fetch(traits, 0) + copies if copies.positive?
    end

    def partners = @partners ||= Partners.new(@seeds.keys + @theme.bases + needed.first(1), allowed, @ready, @points)
    def allowed = @allowed ||= @theme.candidates.reject { |traits| !@seeds.key?(traits) && (traits.burden? || @seeds.keys.any? { |seed| traits.forbids?(seed) }) }

    def copies(cards) = cards.index_with { |traits| @stock.copies(traits) }
    def possible = @possible ||= ExtraPicks.new(copies(allowed.reject(&:extra?)))
    def possible_seeds = (@seeds.keys + needed.first(1)).select { |seed| seed.needs_fusion_spell? && possible.possible?(seed) }

    def needed
      @needed ||= @seeds.keys.reject(&:extra?).flat_map { |seed| seed.purpose.gates.select { |gate| gate.extra? || gate.exact? } }.flat_map do |gate|
        @theme.candidates.select { |traits| traits.extra? && gate.met_by?(traits) }.sort_by { |traits| [ -@points.of(traits), traits.name ] }.lazy.select { |traits| possible.possible?(traits) }.first(NEEDED)
      end
    end


    def put_fusion_spells(deck, fusions)
      partners.fusion_spells(fusions.select(&:needs_fusion_spell?)).each do |spell|
        missing = FUSION_SPELLS - deck.sum { |traits, copies| traits.fusion_spell? ? copies : 0 }
        put(deck, spell, deck.fetch(spell, 0) + missing)
      end
    end

    def family_fusions
      family = allowed.select { |traits| @theme.follows(traits) >= Theme::LINKED && traits.monster? && !traits.extra? }
      @theme.candidates.select { |traits| traits.needs_fusion_spell? && @theme.heart?(traits) && Materials.new(traits).in?(family) }
    end

    def pool = @pool ||= strongest.uniq | start.keys

    def strongest
      groups = allowed.reject(&:extra?).partition(&:monster?)
      groups << groups.first.select(&:scale) if @seeds.keys.any?(&:scale)
      groups.flat_map do |cards|
        cards.sort_by { |traits| [ -@points.of(traits) - (PULL * @theme.pull(traits)), traits.name ] }.lazy.reject { |traits| traits.missing?(@theme.candidates) }.first(POOL)
      end
    end

    def extra_plan = @extra_plan ||= ExtraPlan.new(@seeds.keys, copies(pool), @theme, @points, needed)

    def complete(rooms, worth: -Float::INFINITY)
      loop do
        free = free_copies(rooms)
        (traits, _gain), (_second, next_gain) = @main.best(free.keys, worth:)
        break unless traits

        add_while_best(traits, free[traits], next_gain)
      end
    end

    def add_while_best(traits, copies, next_gain)
      copies.times do
        @main.add(traits, 1)
        break if next_gain && @main.gains([ traits ])[traits] < next_gain
      end
    end

    def free_copies(rooms)
      used = rooms.keys.index_with { |kind| @main.deck.sum { |traits, copies| @kinds[traits].include?(kind) ? copies : 0 } }
      (pool - @left_out).index_with { |traits| [ spare(traits), *(@kinds[traits] & rooms.keys).map { |kind| most(kind, traits, rooms) - used[kind] } ].min }
          .select { |_traits, copies| copies.positive? }
    end

    def most(kind, traits, rooms) = kind == :tribute? && summoners(traits) >= SUMMONERS ? MOST_TRIBUTES : rooms[kind]
    def summoners(traits) = @main.deck.sum { |other, copies| other != traits && other.summons?(traits) ? copies : 0 }
    def spare(traits) = @stock.copies(traits) - @main.deck.fetch(traits, 0)

    def improve
      before = @main.deck.dup
      before.each do |traits, copies|
        added = copies - fixed.fetch(traits, 0)
        next unless added.positive?

        @main.add(traits, -added)
        complete(@rooms, worth: @least)
      end
      before != @main.deck
    end

    def extra
      picked = @seeds.select { |traits, _copies| traits.extra? }
      room = [ Validator::SIZES["extra"].max - picked.values.sum, 0 ].max
      picked.merge(extra_plan.picks(@main.deck, room).index_with(1))
    end
  end
end
