module GameData
  class CardPictures
    SCREEN = "-VG-info."
    ENGLISH = /-(?:EN|NA|AE)-/
    CROP = "5 4 108 154"

    def initialize(client)
      @client = client
    end

    def lines(cards)
      printed = @client.images_by_title(cards.map { |card| card[:name] })
      screens = @client.images_by_revision(cards.map { |card| card[:source] })
      cards.filter_map do |card|
        url = printed[card[:name]]
        next [ card[:code], url ].join("\t") if url&.match?(ENGLISH) && !url.include?(SCREEN)

        screen = screens[card[:source]]
        [ card[:code], screen, CROP ].join("\t") if screen
      end
    end
  end
end
