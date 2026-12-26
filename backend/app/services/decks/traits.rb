module Decks
  class Traits
    QUOTED = CardFilter::QUOTED
    MATERIALS = /\A(?:(?=[\d"]).*|.*\s\+\s.*|Must be Fusion Summoned using any [^.]*)/
    KIND = /(?: (?:Normal|Continuous|Counter|Quick-Play|Field|Equip|Ritual|Fusion|Synchro|Xyz|Pendulum|Effect|Tuner))* (monster|Spell|Trap)s?\b(?!\/)/i
    TOKEN = /tokens?\z/i
    WINS = /\A[^.;]*win the Duel/i
    TOKENS = /\([^)]*ATK[^)]*\)/
    ALSO_CALLED = /\(This card is always treated as [^)]*\)/i
    TITLES = /(?:treated as|name (?:becomes|is)) (?:an? )?"([^"]+)"/
    FUSES = /Fusion Summon 1 (?![^.]*must be)([^.]*?)(?:Fusion Monster|from)/
    RITES = /Ritual Summon ([^.]*?)(?:Ritual Monster|\.)/
    WITHOUT_FUSION_SPELL = /not use "Polymerization"|Special Summoned \(from your Extra Deck\)/
    SUMMONED_BY = /Must (?:first )?be Special Summoned (?:with|by) "([^"]+)"/
    SPECIAL_ONLY = /cannot be Normal Summoned/i
    AGAINST = /opponent|destroy|cannot|negate|except|lose/i
    INVOKES_EXTRA = /Fusion|Synchro|Xyz/
    SUMMONS = /Special Summon ([^.;]*?"[^"]+"[^.;]*?) (?:monsters? )?(?:from your (?:hand|Deck)|, from)/
    FORBIDS = /(?:Neither player can|You cannot) (?:Normal or )?Special Summon ([^.]*)/
    SENTENCE = /(?<=[.;:])\s|, also /
    SENTENCE_END = /(?<=\.)\s|\n/
    FROM_DECK = /from your Deck/i
    SEARCHES = /\b(?:add|place) (?:up to )?([^.;]*?) from your (?:hand or |Main )?Deck/i
    SLOW_SEARCH = /destroy|battle|attack|leaves|sent|Tribute|banish|Counter|Fusion|other Pendulum Zone|except a Pendulum/i
    FAMILY = 0xfff
    SHORTEST = 2
    JUST_A_WORD = [ 0x46, 0x89, 0xcf, 0x200, 0x123, 0xac, 0xa5 ].freeze
    JAPANESE_WORD = [ 0x6e ].freeze
    FIGHTS = 1700
    BIG = { 5 => 2200, 6 => 2200 }.freeze
    BIGGEST = 2600
    ONLY_FAMILY = /If you control a (?:face-up )?monster that is not an? "([^"]+)" monster, destroy this card/
    BURDEN = /Neither player can Special Summon(?: monsters)?\.|When your opponent activates "|restored with "/
    MOST_RACES = 4
    MOST_ATTRIBUTES = 2

    attr_reader :card, :name, :kind, :types, :level, :property, :quoted, :codes, :families, :materials, :from_deck

    def self.quoted(text) = text.scan(QUOTED).flatten.uniq.map { |name| name.gsub(/\bHero\b/, "HERO") }

    def self.of(cards)
      database = Duel::Engine.cards
      cards.map { |card| new(card, database.find(card.engine_code)&.setcodes.to_a) }
    end

    def initialize(card, setcodes)
      @card = card
      @name = card.name
      @kind, @types, @level, @property = card.card_type, card.monster_types, card.level, card.property
      @setcodes = setcodes
      @codes = setcodes.reject { |code| JUST_A_WORD.include?(code & FAMILY) }
      @codes -= JAPANESE_WORD if codes.many?
      @families = codes.map { |code| code & FAMILY }.uniq
      text = card.text.to_s.gsub(WITHOUT_FUSION_SPELL, "").sub(ALSO_CALLED, "").gsub(TOKENS, "")
      @quoted = self.class.quoted(text).reject { |term| term == card.name || term.match?(TOKEN) }
      helped = text.gsub(QUOTED, "").split(SENTENCE).grep_v(AGAINST).join(" ")
      @invokes_extra = helped.match?(INVOKES_EXTRA)
      @helps = CardFilter.new(helped)
      @materials = text.lines.first.to_s[MATERIALS].to_s if extra?
      @from_deck = text.match?(FROM_DECK)
    end

    def races = @helps.races.size > MOST_RACES ? [] : @helps.races
    def attributes = @helps.attributes.size > MOST_ATTRIBUTES ? [] : @helps.attributes
    def titles = @titles ||= [ name, *card.text.to_s.scan(TITLES).flatten ]
    def keys = @keys ||= titles.map(&:downcase).flat_map { |title| [ title, "#{title}s" ] }
    def titled?(name) = keys.include?(name.downcase)
    def in_family?(name) = titled?(name) || (name.length > SHORTEST && of_family?(name))
    def of_family?(name)
      families = FamilyCodes.of(name)
      families.any? ? FamilyCodes.include?(families, @setcodes) : titles.any? { |title| title.include?(name) }
    end

    def named?(names) = names.any? { |name| in_family?(name) || card.card_attribute == name }
    def purpose = @purpose ||= Purpose.new(card)
    def parts = @parts ||= Materials.new(self)
    def scale = @scale ||= (Scale.new(card) if card.scale)
    def race = card.race
    def era = Card::ERA_GROUPS.values.index { |eras| eras.include?(card.era) }
    def card? = true
    def monster? = kind == "Monster"
    def support? = !monster?
    def extra? = types.intersect?(Validator::EXTRA_DECK_TYPES)
    def section = card.deck_section
    def type?(type) = types.include?(type)
    def tuner? = type?("Tuner")
    def trap? = kind == "Trap"
    def field? = kind == "Spell" && property == "Field"
    def equip? = property == "Equip"
    def fighter? = card.attack.to_i >= (tribute? ? BIG.fetch(level, BIGGEST) : FIGHTS)
    def quality = @quality ||= Quality.of(card)
    def tribute? = !ritual? && Quality.tribute?(card)
    def ritual_monster? = type?("Ritual")
    def fuser? = !extra? && card.text.to_s.match?(FUSES)
    def fusion_spell? = !monster? && fuser?

    def fuses = @fuses ||= CardFilter.new(card.text.to_s[FUSES, 1].to_s)
    def fuses?(fusion) = fuser? && fuses.accepts?(fusion)

    def needs_fusion_spell? = type?("Fusion") && summoned_by.nil? && !card.text.to_s.match?(WITHOUT_FUSION_SPELL)
    def summoning = [ types & Validator::EXTRA_DECK_TYPES, (level unless type?("Fusion")), materials, summoned_by, (name if needs_fusion_spell? || materials.empty?) ]
    def summoned_by = card.text.to_s[SUMMONED_BY, 1]

    def ritual? = type?("Ritual") || property == "Ritual"
    def partner?(other) = ritual? && other.ritual? && monster? != other.monster? && (names?(other) || other.names?(self) || summons_ritual?(other) || other.summons_ritual?(self))

    def summons_ritual?(monster)
      which = card.text.to_s[RITES, 1]
      !monster? && !which.nil? && CardFilter.new(which).accepts?(monster)
    end

    def cites?(other) = mentions?(other) || other.mentions?(self)
    def other_scale?(other) = scale && other.scale && scale.low? != other.scale.low?
    def wins_with?(other) = card.text.to_s.match?(WINS) && mentions?(other)
    def needs_all? = extra? || type?("Ritual") || (monster? && card.text.to_s.match?(SPECIAL_ONLY))
    def needed
      return materials.scan(QUOTED).flatten if extra?

      monster? && !needs_all? ? [] : quoted
    end
    def missing?(others) = !extra? && needs_all? && quoted.any? { |term| others.none? { |other| other.in_family?(term) } }

    def names?(other) = quoted_keys.intersect?(other.keys)
    def quoted_keys = @quoted_keys ||= quoted.map(&:downcase)
    def mentions?(other) = quoted.any? { |term| other.in_family?(term) && [ nil, other.kind ].include?(kind_of(term)) }
    def kind_of(term) = (@asked_kinds ||= {}).fetch(term) { @asked_kinds[term] = only_kind(term) }

    def only_kind(term)
      kinds = card.text.to_s.scan(/"#{Regexp.escape(term)}"#{KIND}/).flatten.map(&:capitalize).uniq
      kinds.first if kinds.one?
    end

    def asks_for_kind? = races.any? || attributes.any?
    def searches = @searches ||= (trap? ? [] : sentences).grep_v(SLOW_SEARCH).filter_map { |sentence| sentence[SEARCHES, 1] }.flat_map { |found| Requests.in(found) }
    def sentences = [ card.text, card.pendulum_text ].join("\n").split(SENTENCE_END)
    def finds?(other) = other != self && searches.any? { |request| request.met_by?(other) }
    def picky? = asks_for_kind? || levels?
    def levels? = !monster? && !@helps.levels.nil? && !@invokes_extra
    def burden? = card.text.to_s.match?(BURDEN)
    def dies_beside?(other) = other.monster? && (family = card.text.to_s[ONLY_FAMILY, 1]) && !other.in_family?(family)
    def forbids?(other) = other.needs_all? && card.text.to_s.scan(FORBIDS).flatten.any? { |phrase| !phrase.match?(/except|the turn/) && CardFilter.new(phrase).accepts?(other) }
    def summons?(other) = calling.any? { |filter| filter.accepts?(other) }
    def calling = @calling ||= card.text.to_s.scan(SUMMONS).flatten.map { |phrase| CardFilter.new(phrase) }

    def wants?(other)
      return false unless picky? && other.monster? && (!levels? || @helps.levels.cover?(other.card.level.to_i))

      (races.empty? || races.include?(other.card.race)) && (attributes.empty? || attributes.include?(other.card.card_attribute))
    end
  end
end
