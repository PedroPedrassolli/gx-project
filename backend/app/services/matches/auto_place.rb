module Matches
  module AutoPlace
    MZONE = 0x04
    SZONE = 0x08
    ORDER = [ 2, 1, 3, 0, 4 ].freeze
    ZONES = [ [ MZONE, 0, ORDER ], [ SZONE, 8, ORDER + [ 5 ] ] ].freeze

    module_function

    def pick(prompt)
      zones = free(prompt)
      zones.first(prompt[:count]).flatten.pack("C*") if zones.size >= prompt[:count]
    end

    def free(prompt)
      player = prompt[:player]
      [ player, 1 - player ].each_with_index.flat_map do |owner, side|
        ZONES.flat_map do |location, first_bit, order|
          order.filter_map { |sequence| [ owner, location, sequence ] if prompt[:flag][first_bit + sequence + (16 * side)].zero? }
        end
      end
    end
  end
end
