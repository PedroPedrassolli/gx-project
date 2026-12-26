module Decks
  class Recipe
    class Refused < StandardError; end
    attr_reader :deck

    def initialize(user, character)
      @user = user
      @character = character
      @deck = user.decks.build
    end

    def preview
      check_beaten!
      { cards: entries.sum { |entry| entry[:copies] }, owned: entries.sum { |entry| entry[:have] }, missing: }
    end

    def save
      check_beaten!
      @user.with_lock do
        raise Refused, "Você chegou ao limite de #{Deck::LIMIT_PER_USER} decks." if @user.decks.count >= Deck::LIMIT_PER_USER

        Editor.new(deck).save(name: "#{@character.deck.name} (#{@character.name})".first(40), cards: rows)
      end
    end

    def missing
      @missing ||= with_packs(entries.filter_map { |entry| lacking(entry) })
    end

    private

    def check_beaten!
      return if Characters::Progress.new(@user).wins(@character).positive?

      raise Refused, "Vença #{@character.name} para usar o deck dele como receita."
    end

    def entries
      @entries ||= begin
        cards = Card.where(name: @character.deck.card_names).index_by(&:name)
        owned = @user.collection_cards.where(card_id: cards.values.map(&:id)).pluck(:card_id, :quantity).to_h
        { "main" => @character.deck.main, "extra" => @character.deck.extra }.flat_map do |section, list|
          list.map { |name, copies| entry(cards.fetch(name), section, copies, owned) }
        end
      end
    end

    def entry(card, section, copies, owned) = { card:, section:, copies:, have: [ owned.fetch(card.id, 0), copies ].min }
    def lacking(entry) = ({ card_id: entry[:card].id, quantity: entry[:copies] - entry[:have] } if entry[:have] < entry[:copies])

    def rows
      entries.select { |entry| entry[:have].positive? }
             .map { |entry| { card_id: entry[:card].id, section: entry[:section], quantity: entry[:have], destiny: false } }
    end

    def with_packs(missing)
      packs = PackCard.shown_to(@user).joins(:pack).merge(Pack.shown_to(@user)).where(card_id: missing.pluck(:card_id)).order("packs.position")
                      .pluck(:card_id, "packs.id", "packs.name").group_by(&:first)
      missing.each { |item| item[:packs] = packs.fetch(item[:card_id], []).map { |_, id, name| { id:, name: Pack.title(name) } } }
    end
  end
end
