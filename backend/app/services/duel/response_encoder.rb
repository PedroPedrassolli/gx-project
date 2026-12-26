module Duel
  module ResponseEncoder
    class InvalidChoice < StandardError; end
    IDLE_COMMANDS = %w[summon spsummon reposition mset sset activate battle end shuffle].freeze
    BATTLE_COMMANDS = %w[activate attack main2 end].freeze
    POSITIONS = [ 0x1, 0x2, 0x4, 0x8 ].freeze
    MAX_ITEMS = 150

    module_function

    def encode(prompt_type, choice)
      case prompt_type.to_sym
      when :select_idlecmd then command(IDLE_COMMANDS, choice)
      when :select_battlecmd then command(BATTLE_COMMANDS, choice)
      when :select_chain, :select_option, :announce_number then chosen(choice[:index])
      when :select_effectyn, :select_yesno then yes_or_no(choice[:yes])
      when :select_card, :select_tribute, :select_sum then cards(choice)
      when :select_unselect_card then unselect(choice)
      when :select_position then position(choice[:position])
      when :select_place, :select_disfield then places(choice[:places])
      when :select_counter then counters(choice[:counts])
      when :sort_card, :sort_chain then order(choice[:order])
      when :announce_race then race(choice[:mask])
      when :announce_attrib, :announce_card then announced(choice[:mask] || choice[:code])
      when :rock_paper_scissors then hand(choice[:hand])
      else raise InvalidChoice, "pergunta desconhecida: #{prompt_type}"
      end
    end

    def int(value) = [ value ].pack("l<")

    def chosen(index) = int(integer(index, -1..MAX_ITEMS))

    def yes_or_no(yes) = int(yes == true ? 1 : 0)

    def position(value) = int(one_of(value, POSITIONS))

    def hand(value) = int(integer(value, 1..3))

    def places(values) = list(values, 0..255).pack("C*")

    def counters(values) = list(values, 0..255).pack("s<*")

    def order(values) = values.nil? ? [ -1 ].pack("c") : list(values, 0..MAX_ITEMS).pack("C*")

    def race(mask) = [ integer(mask, 0..(2**63 - 1)) ].pack("Q<")

    def announced(value) = [ integer(value, 0..(2**32 - 1)) ].pack("L<")

    def command(names, choice)
      code = names.index(choice[:command].to_s) || raise(InvalidChoice, "comando desconhecido")
      int((integer(choice[:index] || 0, 0..MAX_ITEMS) << 16) | code)
    end

    def cards(choice)
      return int(-1) if choice[:cancel] == true

      indexes = list(choice[:indexes], 0..MAX_ITEMS)
      [ 0, indexes.size, *indexes ].pack("l<L<L<*")
    end

    def unselect(choice)
      index = integer(choice[:index], -1..MAX_ITEMS)
      index == -1 ? int(-1) : [ 1, index ].pack("l<l<")
    end

    def integer(value, range)
      number = Integer(value, exception: false) if value.is_a?(Integer) || value.is_a?(String)
      raise InvalidChoice, "número fora do esperado" unless number && range.cover?(number)

      number
    end

    def one_of(value, options)
      options.include?(value) ? value : raise(InvalidChoice, "opção desconhecida")
    end

    def list(values, range)
      raise InvalidChoice, "lista fora do esperado" unless values.is_a?(Array) && values.size.between?(1, MAX_ITEMS)

      values.map { |value| integer(value, range) }
    end
  end
end
