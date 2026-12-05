module Decks
  module Text
    SECTIONS = { "main" => "Main Deck", "extra" => "Extra Deck", "side" => "Side Deck" }.freeze
    SECTION_LINE = /\A(main|extra|side)(\s+deck)?:?\z/i
    CARD_LINE = /\A([1-9]\d*)\s*x?\s+(.+?)(\s+\(destiny\))?\z/i

    Result = Struct.new(:rows, :errors)

    module_function

    def parse(text)
      result = Result.new([], [])
      section = "main"
      text.each_line.with_index(1) do |line, number|
        line = line.strip
        next if line.empty? || line.start_with?("#")

        if (header = SECTION_LINE.match(line))
          section = header[1].downcase
        elsif (card = CARD_LINE.match(line))
          result.rows << { section:, name: card[2], quantity: card[1].to_i, destiny: card[3].present? }
        else
          result.errors << "Linha #{number}: não entendi \"#{line.truncate(60)}\"."
        end
      end
      result
    end

    def dump(rows)
      blocks = SECTIONS.filter_map do |section, title|
        lines = rows.select { |row| row[:section] == section }
                    .map { |row| "#{row[:quantity]} #{row[:name]}#{" (Destiny)" if row[:destiny]}" }
        [ title, *lines ].join("\n") if lines.any?
      end
      blocks.join("\n\n") + "\n"
    end
  end
end
