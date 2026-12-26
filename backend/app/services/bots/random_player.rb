module Bots
  class RandomPlayer
    IDLE = { summonable: "summon", spsummonable: "spsummon", repositionable: "reposition", msetable: "mset",
             ssetable: "sset", activatable: "activate" }.freeze
    FEW_CARDS = 14
    MOST_IN_A_SUM = 12

    attr_reader :seen

    def initialize(random, codes)
      @random = random
      @codes = codes
      @seen = Hash.new(0)
      @actions_this_turn = 0
    end

    def choose(prompt)
      type = prompt[:type].to_sym
      @seen[type] += 1
      public_send(type, prompt)
    end

    def select_idlecmd(prompt)
      @actions_this_turn += 1
      actions = IDLE.flat_map { |key, command| prompt[key].each_index.map { |index| { command:, index: } } }
      actions.reject! { |action| action[:command] == "reposition" } if @random.rand < 0.7
      return actions.sample(random: @random) if actions.any? && @actions_this_turn < 12 && @random.rand < 0.75

      @actions_this_turn = 0
      return { command: "battle" } if prompt[:to_bp] && (!prompt[:to_ep] || @random.rand < 0.8)
      return { command: "end" } if prompt[:to_ep]

      actions.sample(random: @random)
    end

    def select_battlecmd(prompt)
      stuck = !prompt[:to_m2] && !prompt[:to_ep]
      if prompt[:attackable].any? && (stuck || @random.rand < 0.85)
        { command: "attack", index: @random.rand(prompt[:attackable].size) }
      elsif prompt[:activatable].any? && (stuck || @random.rand < 0.3)
        { command: "activate", index: @random.rand(prompt[:activatable].size) }
      else
        prompt[:to_m2] && (!prompt[:to_ep] || @random.rand < 0.3) ? { command: "main2" } : { command: "end" }
      end
    end

    def select_chain(prompt)
      chains = prompt[:chains]
      return { index: -1 } if chains.empty? || (!prompt[:forced] && @random.rand < 0.5)

      { index: @random.rand(chains.size) }
    end

    def select_effectyn(_prompt) = { yes: @random.rand < 0.7 }
    def select_yesno(_prompt) = { yes: @random.rand < 0.6 }
    def select_option(prompt) = { index: @random.rand(prompt[:options].size) }
    def announce_number(prompt) = { index: @random.rand(prompt[:options].size) }
    def rock_paper_scissors(_prompt) = { hand: @random.rand(1..3) }

    def select_position(prompt)
      { position: [ 0x1, 0x2, 0x4, 0x8 ].select { |bit| prompt[:positions].anybits?(bit) }.sample(random: @random) }
    end

    def select_card(prompt)
      cards = prompt[:cards]
      return { cancel: true } if prompt[:cancelable] && @random.rand < 0.1

      count = @random.rand(prompt[:min].clamp(1, cards.size)..prompt[:max].clamp(1, cards.size))
      { indexes: cards.each_index.to_a.sample(count, random: @random) }
    end

    def select_tribute(prompt)
      indexes = RandomPlayer.tributes(prompt, prompt[:cards].each_index.to_a.shuffle(random: @random))
      indexes ? { indexes: } : { cancel: true }
    end

    def self.tributes(prompt, order)
      chosen = []
      total = 0
      order.each do |index|
        break if total >= prompt[:min]

        chosen << index
        total += prompt[:cards][index][:release_param]
      end
      chosen if total >= prompt[:min] && chosen.size <= prompt[:max]
    end

    def select_sum(prompt)
      cards = prompt[:cards].each_index.to_a
      few = cards.size <= FEW_CARDS
      valid = valid_sums(prompt, few ? cards : enough_of_each(prompt, cards))
      indexes = few ? valid.to_a.sample(random: @random) : valid.first
      raise "nenhuma soma possível: #{prompt.inspect}" unless indexes

      { indexes: }
    end

    def valid_sums(prompt, cards)
      must = prompt[:must].map { |card| card[:sum] }
      sizes = 1..[ cards.size, MOST_IN_A_SUM ].min
      sizes.lazy.flat_map { |size| cards.combination(size).lazy }.select do |indexes|
        sum_valid?(prompt, must + prompt[:cards].values_at(*indexes).map { |card| card[:sum] }, indexes.size)
      end
    end

    def enough_of_each(prompt, cards)
      cards.shuffle(random: @random).group_by { |index| prompt[:cards][index][:sum] }.flat_map do |value, same|
        same.first((prompt[:acc] / smallest(value).clamp(1..)) + 1)
      end
    end

    def sum_valid?(prompt, values, count)
      acc = prompt[:acc]
      return count.between?(prompt[:min], prompt[:max]) && exact_sum?(values, acc) if prompt[:select_max]

      low = values.map { |value| smallest(value) }
      high = values.sum { |value| pair(value).max }
      high >= acc && low.sum - low.min < acc
    end

    def exact_sum?(values, acc, index = 0)
      return false if acc <= 0 || index == values.size

      normal, other = pair(values[index])
      return acc == normal || acc == other if index == values.size - 1

      (acc > normal && exact_sum?(values, acc - normal, index + 1)) || (other.positive? && acc > other && exact_sum?(values, acc - other, index + 1))
    end

    def pair(value) = [ value & 0xFFFF, value >> 16 ]

    def smallest(value)
      normal, other = pair(value)
      other.positive? && other < normal ? other : normal
    end

    def select_unselect_card(prompt)
      selectable = prompt[:selectable]
      unselectable = prompt[:unselectable]
      return { index: -1 } if prompt[:finishable] && (selectable.empty? || @random.rand < 0.5)
      return { index: @random.rand(selectable.size) } if selectable.any? && (unselectable.empty? || @random.rand < 0.9)
      return { index: selectable.size + @random.rand(unselectable.size) } if unselectable.any?

      { index: -1 }
    end

    def select_disfield(prompt)
      { places: Matches::AutoPlace.free(prompt).sample(prompt[:count], random: @random).flatten }
    end
    alias select_place select_disfield

    def select_counter(prompt)
      counts = Array.new(prompt[:cards].size, 0)
      prompt[:count].times do
        open = prompt[:cards].each_index.select { |index| counts[index] < prompt[:cards][index][:counters] }
        counts[open.sample(random: @random)] += 1
      end
      { counts: }
    end

    def sort_card(prompt)
      return {} if @random.rand < 0.5

      { order: prompt[:cards].each_index.to_a.shuffle(random: @random) }
    end
    alias sort_chain sort_card

    def announce_race(prompt) = { mask: pick_bits(prompt[:available], prompt[:count]) }
    def announce_attrib(prompt) = { mask: pick_bits(prompt[:available], prompt[:count]) }

    def announce_card(prompt)
      rule = Duel::Declarable.new(prompt[:opcodes])
      { code: allowed(rule, @codes) || allowed(rule, Catalog::Snapshot.current.codes.to_a) }
    end

    def allowed(rule, codes) = codes.shuffle(random: @random).find { |code| rule.allows?(Duel::Engine.cards.find(code)) }

    def pick_bits(available, count)
      bits = (0..63).select { |bit| available[bit] == 1 }
      bits.sample(count, random: @random).sum { |bit| 1 << bit }
    end
  end
end
