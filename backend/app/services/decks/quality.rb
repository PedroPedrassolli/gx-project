module Decks
  module Quality
    HELPFUL = { /draw [2-9]/i => 3, /draw 1\b/i => 1, /Special Summon (?:\d|it|that)/i => 1, /destroy (?:it|that|all|both|\d|1|up to)/i => 1, /banish (?:it|that|all|\d)/i => 1,
                /take control/i => 2, /negate the (?:attack|activation|Summon)/i => 1 }.freeze
    AGAINST = [ /destroy (?:it|that|them|the|all|both|as many|up to|\d)/i, /negate (?:the|that|its|their|all|an?)\b/i, /(?:return|shuffle) [^.]{0,80}(?:hand|Deck)/i,
                /(?:loses?|decreases?) [^.]{0,30}\d+/i, /(?:change|to) (?:it |them )?[^.]{0,30}(?:face-down|Defense|Attack) Position/i, /cannot (?:declare an )?attack/i,
                /ATK [^.]{0,30}becomes? (?:0|half)|halve/i ].freeze
    SEARCH = /add .{0,140}? to your hand/im
    SEARCHER = { "Monster" => 1, "Spell" => 4, "Trap" => 2 }.freeze
    WEAK = { /\A(?:You can )?(?:gain|increase your) .{0,30}(?:LP|Life Points)/i => -2, /destroy this (?:face-up )?card|return this card to the hand|End Phase[^.]*(?:destroy|send) it|If you cannot, destroy it/i => -3,
             /attacks[^.]*, (?:it is )?changed? (?:it |this card )?to Defense Position/i => -2, /to your opponent's (?:side of the )?field/i => -6,
             /(?:\A|\n|\. )(?:This card )?cannot attack\b(?! directly| the turn)|can only attack/i => -6, /this card loses \d+ ATK/i => -2 }.freeze
    EASY = [ /(?:\A|[.\n] ?)You can (?:Special Summon this card \(?from your hand\)?\.|Normal Summon(?:\/Set)? this card without Tribut)/i,
             /(?:your opponent controls an? (?:card|monster)|you control no (?:cards|monsters))[^."]{0,80}you can (?:Special|Normal) Summon(?:\/Set)? this card/i,
             /If you control (?!no |only )[^.:]{0,140}you can (?:Special|Normal) Summon(?:\/Set)? this card/i ].freeze
    BOUND = /cannot be Normal Summoned|cannot be Special Summoned except|only be summoned by/i
    LOWERED = /original ATK\S*(?: and DEF)? (?:is|becomes?) (?:(\d+)|halved)/i
    OUTSIDE = { "Spell" => -2, "Trap" => -1 }.freeze
    NOTHING = -4
    WORST = -6
    BEST = 4
    BEST_EFFECT = 1
    EASY_BEST = 5
    TWO_TRIBUTES = 7
    STRONG = 2000
    ORDINARY = 1000
    STEP = 225.0

    module_function

    def of(card) = effect(card) + body(card)

    def effect(card)
      return support(card) unless card.card_type == "Monster"
      return 0 if card.monster_types.exclude?("Effect")

      [ points(card, HELPFUL) + search(card), BEST_EFFECT ].min + [ points(card, WEAK), WORST ].max
    end

    def support(card)
      helpful = [ points(card, HELPFUL) + search(card), BEST ].min
      return AGAINST.any? { |pattern| card.text.to_s.match?(pattern) } ? 0 : NOTHING if helpful.zero?

      helpful + points(card, WEAK.first(1))
    end

    def points(card, table) = table.sum { |pattern, value| card.text.to_s.match?(pattern) ? value : 0 }
    def search(card) = card.text.to_s.match?(SEARCH) ? SEARCHER.fetch(card.card_type) : 0

    def body(card)
      return OUTSIDE.fetch(card.card_type) unless card.card_type == "Monster"

      attack = attack_of(card)
      return ((attack - STRONG) / 800.0).clamp(-2, 1) - 2 if bound?(card)
      return [ (attack - ORDINARY) / STEP, EASY_BEST ].min unless tribute?(card)

      card.level < TWO_TRIBUTES ? ((attack - STRONG) / 200.0).clamp(-2, 2) : ((attack - STRONG) / 800.0).clamp(-2, 1) - 2
    end

    def attack_of(card)
      _all, lowered = card.text.to_s.match(LOWERED).to_a if card.level.to_i > 4
      return card.attack || ORDINARY unless _all

      lowered&.to_i || (card.attack.to_i / 2)
    end

    def bound?(card) = !card.monster_types.intersect?(Validator::EXTRA_DECK_TYPES + [ "Ritual" ]) && card.monster_types.include?("Effect") && card.text.to_s.match?(BOUND)

    def tribute?(card)
      card.card_type == "Monster" && !card.extra_deck? && card.level.to_i > 4 && EASY.none? { |pattern| card.text.to_s.match?(pattern) }
    end
  end
end
