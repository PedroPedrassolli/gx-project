module Decks
  class Request
    TYPES = %w[Tuner Fusion Synchro Xyz Ritual Pendulum Normal Effect Gemini Toon Union Spirit Flip].freeze
    PROPERTIES = %w[Continuous Field Equip Quick-Play Counter Ritual Normal].freeze
    KINDS = { "Monster" => /monster/i, "Spell" => /\bSpells?\b/, "Trap" => /\bTraps?\b/ }.freeze
    FAMILY = /monster|card|Spell|Trap|#{TYPES.join("|")}/i
    OTHERS = /non-(\w+)/
    FORCE = /with (?:an? )?(?:original )?(\d+) or (less|more) (ATK|DEF)/

    attr_reader :text, :names, :amount

    def initialize(text, amount: nil)
      around = text.gsub(CardFilter::QUOTED, "")
      words = around.gsub(OTHERS, "").scan(/[A-Z][\w-]+/).map(&:singularize)
      @text = text
      @amount = amount || text[/\A\d+/].to_i.clamp(1, Needs::MOST)
      @names = Traits.quoted(text)
      @family = around.match?(FAMILY)
      @kinds = KINDS.select { |_kind, pattern| around.match?(pattern) }.keys
      @types, @properties = (@kinds - [ "Monster" ]).any? ? [ [], PROPERTIES & words ] : [ TYPES & words, [] ]
      @others = around.scan(OTHERS).flatten.map(&:singularize)
      @filter = CardFilter.new(around)
      @force = around.match(FORCE)&.captures
    end

    def at(level, amount: 1)
      dup.tap do |same|
        same.level = level
        same.amount = amount
      end
    end

    def specific? = names.any?
    def key = [ text, @level ]
    def exact? = specific? && !@family
    def extra? = @types.intersect?(Validator::EXTRA_DECK_TYPES)
    def met_by?(traits) = fits?(traits) && (@level.nil? || traits.level == @level) && named?(traits) && @filter.accepts?(traits) && strong?(traits)

    protected

    attr_writer :level, :amount

    private

    def named?(traits) = !specific? || names.any? { |name| @family ? traits.in_family?(name) : traits.titled?(name) }

    def strong?(traits)
      return true unless @force

      limit, side, stat = @force
      value = (stat == "ATK" ? traits.card.attack : traits.card.defense).to_i
      side == "less" ? value <= limit.to_i : value >= limit.to_i
    end

    def fits?(traits)
      (@kinds.empty? || @kinds.include?(traits.kind)) && (@types - traits.types).empty? && !@others.intersect?(traits.types) &&
        (@properties.empty? || @properties.include?(traits.property))
    end
  end
end
