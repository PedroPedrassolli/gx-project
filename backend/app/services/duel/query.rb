module Duel
  module Query
    DECK = 0x01
    HAND = 0x02
    MONSTERS = 0x04
    SPELLS = 0x08
    GRAVE = 0x10
    BANISHED = 0x20
    EXTRA = 0x40
    MONSTER_AND_SPELL_ZONES = 7 + 8

    CODE = 0x1
    POSITION = 0x2
    ATTACK = 0x100
    DEFENSE = 0x200
    IS_PUBLIC = 0x100000
    LAST = 0x80000000
    CARD_FLAGS = CODE | POSITION | ATTACK | DEFENSE | IS_PUBLIC

    module_function

    def cards(bytes)
      reader = ByteReader.new(bytes)
      finish = reader.u32 + 4
      cards = []
      cards << card(reader) while reader.offset < finish
      cards
    end

    def card(reader)
      size = reader.u16
      return if size.zero?

      card = {}
      loop do
        field = reader.u32
        break if field == LAST

        value = reader.bytes(size - 4)
        case field
        when CODE then card[:code] = value.unpack1("L<")
        when POSITION then card[:position] = value.unpack1("L<")
        when ATTACK then card[:atk] = value.unpack1("l<")
        when DEFENSE then card[:def] = value.unpack1("l<")
        when IS_PUBLIC then card[:public] = value.getbyte(0) == 1
        end
        size = reader.u16
      end
      card
    end

    def field(bytes)
      reader = ByteReader.new(bytes)
      _options = reader.u32
      Array.new(2) do
        lp = [ reader.i32, 0 ].max
        MONSTER_AND_SPELL_ZONES.times { _position_and_materials = reader.bytes(5) if reader.u8 == 1 }
        { lp:, deck: reader.u32, hand: reader.u32, grave: reader.u32, banished: reader.u32, extra: reader.u32 }.tap { reader.u32 }
      end
    end
  end
end
