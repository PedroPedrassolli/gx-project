module Decks
  module Ydk
    HEADERS = { "#main" => "main", "#extra" => "extra", "!side" => "side" }.freeze

    module_function

    def parse(text)
      section = "main"
      copies = Hash.new(0)
      text.each_line do |line|
        line = line.strip
        section = HEADERS[line] if HEADERS.key?(line)
        copies[[ section, line.to_i ]] += 1 if line.match?(/\A\d+\z/)
      end
      copies.map { |(section, code), quantity| { section:, code:, quantity: } }
    end

    def dump(rows)
      lines = [ "#created by Duel Project" ]
      HEADERS.each do |header, section|
        lines << header
        rows.select { |row| row[:section] == section }.each { |row| lines.concat([ row[:code] ] * row[:quantity]) }
      end
      lines.join("\n") + "\n"
    end
  end
end
