module Bots
  class Player
    MISTAKES = { 1 => 0.2, 2 => 0.07, 3 => 0.0 }.freeze
    RESPONDS = { 1 => 0.6, 2 => 0.9, 3 => 1.0 }.freeze
    MAX_ACTIONS = 15

    MONSTER = 0x1
    TRAP = 0x4
    QUICKPLAY = 0x10000
    EQUIP = 0x40000
    COUNTER = 0x100000
    ATTACK = 0x1
    DEFENSE = 0x4

    ATTACK_TARGET = 549
    GOOD_FOR_OWNER = [ 506, 508, 509, 518, 527 ].freeze

    RULES = %i[select_idlecmd select_battlecmd select_card select_unselect_card select_tribute select_chain
               select_effectyn select_yesno select_position sort_card sort_chain].freeze

    DARK_HOLE = 53_129_443
    HEAVY_STORM = 19_613_556
    GIANT_TRUNADE = 42_703_248
    MYSTICAL_SPACE_TYPHOON = 5_318_639
    TWISTER = 45_939_841
    DUST_TORNADO = 60_082_869
    CAREFUL = {
      DARK_HOLE => :behind_in_monsters,
      HEAVY_STORM => :behind_in_spells,
      GIANT_TRUNADE => :behind_in_spells,
      MYSTICAL_SPACE_TYPHOON => :their_spells,
      TWISTER => :their_spells,
      DUST_TORNADO => :their_spells
    }.freeze

    def initialize(team:, skill:, random:, codes:)
      @team = team
      @skill = skill
      @random = random
      @guesser = RandomPlayer.new(random, codes)
      @activated = Hash.new(0)
    end

    def choose(view)
      new_turn(view[:turn])
      @view = view
      prompt = view[:prompt]
      type = prompt[:type].to_sym
      return guess(prompt) if RULES.exclude?(type) || @random.rand < MISTAKES.fetch(@skill)

      send(type, prompt)
    end

    def guess(prompt) = @guesser.choose(prompt)

    private

    def new_turn(turn)
      return if turn == @turn

      @turn = turn
      @actions = 0
      @activated.clear
    end

    def select_idlecmd(prompt)
      @actions += 1
      action = (special_summon(prompt) || activate(prompt) || normal_summon(prompt) || set_monster(prompt) ||
                set_spell_or_trap(prompt) || reposition(prompt) if @actions <= MAX_ACTIONS)
      action || end_main(prompt)
    end

    def special_summon(prompt)
      index = best_index(prompt[:spsummonable]) { |card| attack_of(card[:code]) }
      { command: "spsummon", index: } if index
    end

    def activate(prompt)
      index = prompt[:activatable].each_index.find do |i|
        card = prompt[:activatable][i]
        !type?(card[:code], TRAP) && worth_it?(card[:code]) && @activated[card.values_at(:code, :description)] < 2
      end
      return unless index

      @activated[prompt[:activatable][index].values_at(:code, :description)] += 1
      { command: "activate", index: }
    end

    def worth_it?(code)
      return monsters(mine).any? { |card| !card[:face_down] } if type?(code, EQUIP)

      case CAREFUL[code]
      when :behind_in_monsters then monsters(theirs).size > monsters(mine).size
      when :behind_in_spells then spells(theirs).size > spells(mine).size
      when :their_spells then spells(theirs).any?
      else true
      end
    end

    def normal_summon(prompt)
      cards = prompt[:summonable]
      strongest = monsters(mine).map { |card| card[:atk].to_i }.max.to_i
      options = cards.each_index.reject { |i| weak_tribute?(cards[i][:code], strongest) }
      index = options.max_by { |i| attack_of(cards[i][:code]) }
      return unless index
      return if attack_of(cards[index][:code]) < threat && prompt[:msetable].any? { |card| no_tribute?(card[:code]) }

      { command: "summon", index: }
    end

    def weak_tribute?(code, strongest) = level_of(code) >= 5 && attack_of(code) <= strongest

    def no_tribute?(code) = level_of(code) <= 4

    def set_monster(prompt)
      options = prompt[:msetable].each_index.select { |i| no_tribute?(prompt[:msetable][i][:code]) }
      index = options.max_by { |i| defense_of(prompt[:msetable][i][:code]) }
      { command: "mset", index: } if index
    end

    def set_spell_or_trap(prompt)
      index = prompt[:ssetable].each_index.find { |i| type?(prompt[:ssetable][i][:code], TRAP | QUICKPLAY) }
      { command: "sset", index: } if index
    end

    def reposition(prompt)
      index = prompt[:repositionable].each_index.find do |i|
        card = mine[:monsters][prompt[:repositionable][i][:sequence]]
        card && switch_position?(card)
      end
      { command: "reposition", index: } if index
    end

    def switch_position?(card)
      return card[:defense] && card[:atk].to_i > threat if @view[:phase] == "main1"

      !card[:defense] && card[:atk].to_i < threat && card[:def].to_i > card[:atk].to_i
    end

    def end_main(prompt)
      return { command: "battle" } if prompt[:to_bp] && @view[:phase] == "main1" && monsters(mine).any? { |card| !card[:defense] }
      return { command: "end" } if prompt[:to_ep]

      guess(prompt)
    end

    def select_battlecmd(prompt)
      attack = prompt[:attackable].each_index.filter_map { |i| plan_attack(prompt[:attackable][i], i) }.max_by(&:last)
      if attack
        @target = attack[1]
        return { command: "attack", index: attack.first }
      end
      return { command: "main2" } if prompt[:to_m2]
      return { command: "end" } if prompt[:to_ep]

      { command: "attack", index: 0 }
    end

    def plan_attack(attacker, index)
      power = mine[:monsters][attacker[:sequence]]&.dig(:atk).to_i
      targets = theirs[:monsters].each_with_index.filter_map { |card, sequence| [ sequence, card ] if card }
      return [ index, nil, power ] if targets.empty?

      sequence, value = targets.filter_map { |seq, card| [ seq, target_value(card, power) ] }.select(&:last).max_by(&:last)
      [ index, sequence, value ] if sequence
    end

    def target_value(card, power)
      return (power >= 1900 ? 1 : nil) if card[:face_down]

      guard = card[:defense] ? card[:def].to_i : card[:atk].to_i
      card[:atk].to_i + 1 if power > guard
    end

    def select_card(prompt)
      cards = prompt[:cards]
      if prompt[:hint] == ATTACK_TARGET
        planned = cards.index { |card| card[:controller] != @team && card[:sequence] == @target }
        return { indexes: [ planned || cards.each_index.min_by { |i| value_of(cards[i]) } ] }
      end
      ranked = cards.each_index.sort_by { |i| -score(cards[i], prompt[:hint]) }
      { indexes: ranked.first(prompt[:min].clamp(1, cards.size)) }
    end

    def select_unselect_card(prompt)
      return { index: -1 } if prompt[:finishable] || prompt[:selectable].empty?

      { index: prompt[:selectable].each_index.max_by { |i| score(prompt[:selectable][i], prompt[:hint]) } }
    end

    def score(card, hint)
      value = value_of(card)
      good_for_owner = GOOD_FOR_OWNER.include?(hint)
      (card[:controller] == @team) == good_for_owner ? value : -value
    end

    def value_of(card)
      on_field = side(card[:controller])[:monsters][card[:sequence]] if card[:location] == Duel::Query::MONSTERS
      return on_field[:atk].to_i if on_field&.key?(:atk)
      return 1200 if card[:code].to_i.zero?

      type?(card[:code], MONSTER) ? attack_of(card[:code]) : 1000
    end

    def select_tribute(prompt)
      indexes = RandomPlayer.tributes(prompt, prompt[:cards].each_index.sort_by { |i| value_of(prompt[:cards][i]) })
      indexes ? { indexes: } : guess(prompt)
    end

    def select_chain(prompt)
      chains = prompt[:chains]
      return { index: 0 } if prompt[:forced] || prompt[:spe_count].to_i.positive?

      types = response_types
      index = chains.index { |card| type?(card[:code], types) } if types && @random.rand < RESPONDS.fetch(@skill)
      { index: index || -1 }
    end

    def response_types
      event = @view[:events].to_a.reverse.find { |item| %w[attack summon chain chain_solved].include?(item[:type]) }
      return unless event && event[:type] != "chain_solved"

      controller = event[:type] == "attack" ? event.dig(:attacker, :controller) : event[:controller]
      return if controller == @team

      event[:type] == "chain" ? COUNTER : TRAP | QUICKPLAY
    end

    def select_effectyn(_prompt) = { yes: true }
    def select_yesno(_prompt) = { yes: true }

    def select_position(prompt)
      attack = attack_of(prompt[:code]) >= threat || attack_of(prompt[:code]) >= defense_of(prompt[:code])
      preferred = attack ? [ ATTACK, DEFENSE ] : [ DEFENSE, ATTACK ]
      position = preferred.find { |bit| prompt[:positions].anybits?(bit) }
      position ? { position: } : guess(prompt)
    end

    def sort_card(_prompt) = {}
    alias sort_chain sort_card

    def mine = side(@team)
    def theirs = side(1 - @team)
    def side(team) = @view[:sides][team]
    def monsters(side) = side[:monsters].compact
    def spells(side) = [ *side[:spells], side[:field_spell] ].compact

    def threat = monsters(theirs).reject { |card| card[:face_down] }.map { |card| card[:atk].to_i }.max.to_i

    def best_index(cards, &)
      cards.each_index.max_by { |i| yield cards[i] }
    end

    def card(code) = Duel::Engine.cards.find(code)
    def attack_of(code) = [ card(code)&.attack || 0, 0 ].max
    def defense_of(code) = [ card(code)&.defense || 0, 0 ].max
    def level_of(code) = card(code)&.level || 0
    def type?(code, flags) = (card(code)&.type || 0).anybits?(flags)
  end
end
