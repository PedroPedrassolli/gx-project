module Decks
  class Materials
    PARTS = /\s\+\s/
    MOST = 3
    ANY = /\bmonsters?\b.*\((?:Synchro|Xyz|Fusion)/
    MORE = /\d\+|or more/

    FROM_HAND = /from (?:your|either|their) (?:hand|Deck)/
    FROM_GRAVE = /from your [^.]*(?:GY|Graveyard)/
    IN_HAND = 3

    Spell = Data.define(:fusion, :materials) do
      def text = "magia de Fusão"
      def key = [ text, fusion.name ]
      def amount = 1
      def extra? = false
      def specific? = true
      def met_by?(traits) = traits.fuses?(fusion) && traits.card.text.match?(materials > IN_HAND ? FROM_GRAVE : FROM_HAND)
    end

    def self.parts(text) = text.start_with?("Must") ? Requests.in(text) : text.split(PARTS).tally.map { |part, times| Request.new(part, amount: (times if times > 1)) }

    def initialize(target)
      @target = target
      @parts = self.class.parts(target.materials)
    end

    def choices = @choices ||= all_choices
    def without_spell = choices.map { |requests| requests.grep(Request) }
    def fused_by?(spell) = key.any? { |request| request.met_by?(spell) }
    def in?(monsters) = @parts.any? && @parts.all? { |part| monsters.any? { |traits| material?(part, traits) } }
    def pieces(monsters) = @parts.map { |part| [ part.amount.clamp(1, MOST), monsters.select { |traits| material?(part, traits) } ] }
    def accepts?(traits) = @parts.any? { |part| material?(part, traits) }
    def tuner?(traits) = traits.tuner? && material?(@parts.first, traits)
    def other?(traits) = !traits.tuner? && @parts.drop(1).any? { |part| material?(part, traits) }
    def cites?(traits) = @parts.any? { |part| part.exact? && material?(part, traits) }
    def names?(traits) = @parts.any? { |part| part.specific? && material?(part, traits) }

    private

    def all_choices
      return [] if @target.materials.match?(ANY) || @parts.any?(&:extra?)
      return levels if @target.type?("Synchro")
      return @target.purpose.choices if @parts.empty?

      [ [ *@parts, *key ] ]
    end

    def material?(part, traits) = traits.monster? && part.met_by?(traits)

    def key = @key ||= summoner

    def summoner
      return [ Request.new("\"#{@target.summoned_by}\"") ] if @target.summoned_by

      @target.needs_fusion_spell? ? [ Spell.new(@target, @parts.sum(&:amount)) ] : []
    end

    def levels
      return [] unless @parts.size == 2 && @parts.sum(&:amount) <= MOST

      (1...@target.level).flat_map do |level|
        [ level, @target.level - level ].zip(@parts).map { |sum, part| summing(part, sum) }.reduce(:product).map(&:flatten)
      end
    end

    def summing(part, sum)
      return [ [ part.at(sum) ] ] unless part.amount > 1 || part.text.match?(MORE)

      pairs = (1..sum / 2).map { |level| level * 2 == sum ? [ part.at(level, amount: 2) ] : [ part.at(level), part.at(sum - level) ] }
      part.amount > 1 ? pairs : [ [ part.at(sum) ], *pairs ]
    end
  end
end
