module GameData
  class EraText
    SET_CODE = /\A[A-Z0-9]+-[A-Z]*\d+\z/

    def initialize(client, released_on)
      @client, @released_on = client, released_on
    end

    def texts(names)
      pages = @client.pages_by_title(names.map { |name| "Card Errata:#{name}" })
      versions = names.filter_map { |name| (page = pages["Card Errata:#{name}"]) && [ name, page ] }
                      .to_h { |name, page| [ name, [ page, Wikitext.errata_versions(page.text) ] ] }
      dates = set_dates(versions.values.flat_map { |_page, list| list.filter_map { |version| first_set(version) } })
      versions.filter_map do |name, (page, list)|
        chosen = pick(list, dates)
        [ name, { texto: chosen[:texto], fonte: page.revision } ] if chosen
      end.to_h
    end

    private

    def pick(list, dates)
      texts = list.select { |version| version[:texto].to_s.scan(/[A-Za-z]+/).size >= 3 }
      printed = texts.select { |version| (date = printed_on(version, dates)) && date <= @released_on }
      printed.last || texts.first
    end

    def printed_on(version, dates)
      set = first_set(version)
      set ? dates[set] : Wikitext.date(version[:legenda])
    end

    def first_set(version) = Wikitext.links(version[:legenda]).find { |title| !title.match?(SET_CODE) }

    def set_dates(titles)
      @client.pages_by_title(titles.uniq, section: 0).transform_values { |page| Wikitext.release_date(page.text) }
    end
  end
end
