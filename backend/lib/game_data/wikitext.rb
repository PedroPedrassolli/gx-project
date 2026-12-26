require "cgi/escape"
require "active_support/core_ext/object/blank"

module GameData
  module Wikitext
    module_function

    def field(text, name) = uncommented(text[/^\|\s*#{Regexp.escape(name)}\s*=[ \t]*(.*)$/, 1])

    def long_field(text, name) = uncommented(text[/^\|\s*#{Regexp.escape(name)}\s*=[ \t]*(.*?)(?=^\||^\}\}|\z)/m, 1])

    def uncommented(value) = value&.gsub(/<!--.*?(?:-->|\z)/m, "")&.strip.presence

    def plain(text)
      return if text.blank?

      cleaned = text.gsub(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/, '\\1').gsub(/'{2,}/, "")
                    .gsub(/\{\{Hover\|([^|{}]*)\|[^{}]*\}\}/) { Regexp.last_match(1) == "*" ? "" : Regexp.last_match(1) }
                    .gsub(%r{<br\s*/?>}i, "\n").gsub(/<[^>]*>/, "")
      CGI.unescapeHTML(cleaned).gsub(/[ \t]+/, " ").gsub(/ ?\n ?/, "\n").strip.presence
    end

    def errata_versions(text)
      english = section(text, "English")
      english.scan(/^\|\s*lore(\d+)\s*=/).flatten.map do |number|
        { texto: plain(long_field(english, "lore#{number}")), legenda: field(english, "cap#{number}").to_s }
      end
    end

    def release_date(text)
      %w[en_release_date na_release_date eu_release_date oc_release_date au_release_date]
        .filter_map { |name| date(field(text, name)) }.min
    end

    def date(text)
      match = text.to_s.match(/([A-Z][a-z]+) (\d{1,2}), (\d{4})/)
      month = match && Date::MONTHNAMES.index(match[1])
      return Date.new(match[3].to_i, month, match[2].to_i) if month

      archived = text.to_s[%r{web\.archive\.org/web/(\d{8})}, 1]
      Date.strptime(archived, "%Y%m%d") if archived
    end

    def card_infobox?(text)
      text.match?(/^\{\{\s*(?:CardTable2|[^{}|\n]*\bcard)\s*(?:\||$)/i)
    end

    def card_hatnote(text)
      text.scan(/\{\{(For|About)\|([^{}]*)\}\}/).each do |template, body|
        items = body.gsub(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/, '\\1').split("|").map(&:strip)
        items.shift if template == "About"
        items.each_slice(2) do |about, title|
          return title.delete('"') if title && about.match?(/\bcard\b/i) && !about.match?(/anime|manga|rush/i)
        end
      end
      nil
    end

    def section(text, name)
      text[/^==\s*#{Regexp.escape(name)}\s*==\s*$(.*?)(?=^==[^=]|\z)/m, 1].to_s
    end

    def set_list(text)
      body = text[/\{\{Video game set list.*?\|\s*cards\s*=(.*?)\}\}/m, 1].to_s
      body.lines.filter_map do |line|
        title, rarity, quantity = line.split(";").map(&:strip)
        next if title.blank?

        { title:, rarity: rarity.presence, quantity: (quantity.presence || 1).to_i }
      end
    end

    def base_title(title)
      title.sub(/\s*\([^()]*\)\s*\z/, "")
    end

    def card_name(title)
      title.sub(/(\s*\([^()]*\))+\s*\z/, "")
    end

    def pack_price(text)
      match = text.match(/costs ([\d,]+) DP and contains (\d+) cards/)
      match && { price: match[1].delete(",").to_i, cards: match[2].to_i }
    end

    def converter_groups(text)
      groups = Hash.new { |hash, amount| hash[amount] = [] }
      amount = nil
      text.each_line do |line|
        if (opened = line[/^;\s*(\d+)\s*$/, 1])
          amount = opened.to_i
        elsif amount && (title = line[/^:\s*(.+?)\s*$/, 1])
          groups[amount] << title
        end
      end
      groups
    end

    def numbered_items(text, section_name)
      section(text, section_name).scan(/^\*\s*(\d+)\.\s*(.+?)\s*$/).map do |number, item|
        { number: number.to_i, text: item }
      end
    end

    def limitation_list(text)
      body = text[/\{\{Limitation status list.*?\|\s*cards\s*=(.*?)\}\}/m, 1].to_s
      body.lines.filter_map do |line|
        title, status = line.split(";").map(&:strip)
        { title:, status: } if title.present? && status.present?
      end
    end

    def linked_items(text, section_name)
      section(text, section_name).scan(/^\*\s*\[\[([^\]|]+)/).flatten.map(&:strip)
    end

    def links(text)
      text.scan(/\[\[([^\]|]+)/).flatten.map(&:strip)
    end

    def disc_cards(text)
      text.lines.filter_map do |line|
        game, card = links(line)
        [ game[/(\d+)\z/, 1]&.to_i || 1, card ] if card
      end
    end
  end
end
