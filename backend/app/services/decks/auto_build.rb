module Decks
  class AutoBuild
    class Refused < StandardError; end

    SIZE = 40

    def initialize(user, rows)
      @user = user
      @given = rows
      @stock = Stock.new(user)
      @ready = ReadyDecks.all
    end

    def call = { cards: rows, **BuildReport.new(@user, seeds: seeds.keys, picked:, theme: best.theme).to_h }

    def rows
      picked.map do |traits, copies|
        { card_id: traits.card.id, section: traits.section, quantity: copies, destiny: destiny.include?(traits.card.id) }
      end
    end

    private

    def seeds
      @seeds ||= @given.to_h do |row|
        traits = @stock.find(row[:card_id]) || raise(Refused, "Escolha cartas que você tem.")
        [ traits, row[:quantity].clamp(1, [ @stock.copies(traits), 1 ].max) ]
      end.presence || raise(Refused, "Escolha uma carta para montar o deck em volta dela.")
    end

    def picked = @picked ||= best.cards
    def best = @best ||= Theme.options(seeds, @stock, @ready).map { |theme| Composition.new(seeds, theme, @stock, @ready) }.max_by(&:total)
    def destiny = @destiny ||= @given.select { |row| row[:destiny] }.pluck(:card_id)
  end
end
