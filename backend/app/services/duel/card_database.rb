require "sqlite3"

module Duel
  class CardDatabase
    TYPE_NORMAL = 0x10
    TYPE_PENDULUM = 0x1000000
    TYPE_LINK = 0x4000000
    DEFAULT_FILES = %w[cards.cdb cards-unofficial.cdb].freeze
    QUERY = "SELECT id, alias, setcode, type, atk, def, level, race, attribute FROM datas WHERE id = ?".freeze
    STRINGS = "SELECT #{(1..16).map { |number| "str#{number}" }.join(", ")} FROM texts WHERE id = ?".freeze
    TEXTS = "SELECT name, desc FROM texts WHERE id = ?".freeze
    OTHER_ARTS = <<~SQL.freeze
      SELECT card.id, card.alias FROM datas card
      JOIN texts name ON name.id = card.id
      JOIN texts original ON original.id = card.alias AND original.name = name.name
    SQL

    Card = Data.define(:code, :alias_code, :setcodes, :type, :level, :lscale, :rscale,
                       :attack, :defense, :link_marker, :race, :attribute)

    def self.default
      new(DEFAULT_FILES.map { |name| Rails.root.join("vendor/engine/BabelCDB", name) })
    end

    def initialize(paths)
      @databases = paths.map { |path| SQLite3::Database.new(path.to_s, readonly: true) }
      @cards = {}
      @setcode_pointers = {}
      @mutex = Mutex.new
    end

    def find(code)
      @mutex.synchronize { card_for(code) }
    end

    def strings(code)
      @mutex.synchronize do
        @strings ||= {}
        @strings[code] ||= @databases.lazy.map { |database| database.get_first_row(STRINGS, [ code ]) }.find(&:itself) || []
      end
    end

    def texts(code)
      @mutex.synchronize do
        @texts ||= {}
        @texts.fetch(code) { @texts[code] = @databases.lazy.map { |database| database.get_first_row(TEXTS, [ code ]) }.find(&:itself) }
      end
    end

    def other_arts
      @mutex.synchronize { @other_arts ||= @databases.flat_map { |database| database.execute(OTHER_ARTS) }.to_h }
    end

    def fill(code, data)
      @mutex.synchronize do
        card = card_for(code)
        data[:code] = code
        data[:setcodes] = setcode_pointer(code, card&.setcodes || [])
        copy(card, data) if card
      end
    end

    private

    def card_for(code)
      return @cards[code] if @cards.key?(code)

      row = @databases.lazy.filter_map { |db| db.get_first_row(QUERY, code) }.first
      @cards[code] = row && build_card(*row)
    end

    def copy(card, data)
      data[:alias] = card.alias_code
      data[:type] = card.type
      data[:level] = card.level
      data[:attribute] = card.attribute
      data[:race] = card.race
      data[:attack] = card.attack
      data[:defense] = card.defense
      data[:lscale] = card.lscale
      data[:rscale] = card.rscale
      data[:link_marker] = card.link_marker
    end

    def build_card(code, alias_code, setcode, type, attack, defense, level, race, attribute)
      link = type.anybits?(TYPE_LINK)
      Card.new(
        code:, alias_code:, type:, race:, attribute:, attack:,
        setcodes: Array.new(4) { |index| (setcode >> (16 * index)) & 0xffff }.reject(&:zero?),
        level: level & 0xff,
        lscale: (level >> 24) & 0xff,
        rscale: (level >> 16) & 0xff,
        defense: link ? 0 : defense,
        link_marker: link ? defense : 0
      )
    end

    def setcode_pointer(code, setcodes)
      @setcode_pointers[code] ||= FFI::MemoryPointer.new(:uint16, setcodes.size + 1).tap do |pointer|
        pointer.write_array_of_uint16(setcodes + [ 0 ])
      end
    end
  end
end
