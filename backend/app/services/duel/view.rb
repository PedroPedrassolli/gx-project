module Duel
  class View
    FACE_DOWN = 0x2 | 0x8
    DEFENSE = 0x4 | 0x8
    PHASES = { 0x01 => "draw", 0x02 => "standby", 0x04 => "main1", 0x100 => "main2", 0x200 => "end" }.freeze
    BATTLE = 0x08 | 0x10 | 0x20 | 0x40 | 0x80
    PROMPT_LISTS = %i[summonable spsummonable repositionable msetable ssetable activatable attackable
                      cards must selectable unselectable chains].freeze
    CODE_KEYS = %i[code codes deck_top].freeze

    def initialize(engine, viewer)
      @engine = engine
      @viewer = viewer
    end

    def to_h(turn:, turn_team:, phase:, prompt:, prompt_team:, events: [], chain: [])
      view = { you: @viewer, turn:, turn_team:, phase: phase_name(phase), sides:, waiting_for: prompt_team,
               prompt: (mask(prompt) if prompt && prompt_team == @viewer),
               events: events.map { |event| Events.mask(event, @viewer) }, chain: chain.map { |link| with_text(link) } }.compact
      cards = engine_cards(view)
      cards.empty? ? view : view.merge(cards:)
    end

    def sides
      field = @engine.query_field
      [ 0, 1 ].map { |team| side(team, field[team]) }
    end

    private

    def phase_name(phase) = phase.anybits?(BATTLE) ? "battle" : PHASES[phase]

    def engine_cards(view)
      codes = Set.new
      collect_codes(view, codes)
      known = Catalog::Snapshot.current.codes
      codes.reject { |code| code.zero? || known.include?(code) }.filter_map { |code| CardSummary.call(code) }
           .index_by { |card| card[:code] }
    end

    def collect_codes(value, codes)
      case value
      when Hash then value.each { |key, item| CODE_KEYS.include?(key) ? codes.merge(Array(item)) : collect_codes(item, codes) }
      when Array then value.each { |item| collect_codes(item, codes) }
      end
    end

    def side(team, counts)
      mine = team == @viewer
      spells = @engine.query_location(team, Query::SPELLS)
      {
        team:, lp: counts[:lp], deck: counts[:deck], deck_top: deck_top(team), extra: counts[:extra],
        hand: @engine.query_location(team, Query::HAND).map { |card| hand_card(card, mine) },
        monsters: @engine.query_location(team, Query::MONSTERS).first(5).map { |card| field_card(card, mine) },
        spells: spells.first(5).map { |card| field_card(card, mine, monster: false) },
        field_spell: field_card(spells[5], mine, monster: false),
        grave: @engine.query_location(team, Query::GRAVE).map { |card| { code: card[:code] } },
        banished: @engine.query_location(team, Query::BANISHED).map { |card| card[:public] || mine ? { code: card[:code] } : { hidden: true } },
        extra_cards: (@engine.query_location(team, Query::EXTRA).map { |card| { code: card[:code] } } if mine)
      }.compact
    end

    def deck_top(team) = (@engine.query_location(team, Query::DECK).last&.dig(:code) if @engine.deck_reversed)

    def hand_card(card, mine)
      return { hidden: true } unless mine || card[:public]

      { code: card[:code], public: (true if mine && card[:public]) }.compact
    end

    def field_card(card, mine, monster: true)
      return if card.nil?

      face_down = card[:position].anybits?(FACE_DOWN)
      shown = { face_down:, defense: monster && card[:position].anybits?(DEFENSE) }
      return shown if face_down && !mine

      shown.merge(code: card[:code], atk: card[:atk], def: card[:def])
    end

    def mask(prompt)
      shown = prompt.to_h do |key, value|
        [ key, PROMPT_LISTS.include?(key) ? value.map { |card| with_text(hidden?(card) ? card.merge(code: 0) : card) } : value ]
      end
      shown[:options_text] = shown[:options].map { |option| text(option) } if shown[:type].to_s == "select_option"
      shown[:hint_text] = text(shown[:hint]) if shown[:hint]
      with_text(shown)
    end

    def with_text(item)
      item[:description] ? item.merge(text: text(item[:description])) : item
    end

    def text(description)
      return "Usar o Destiny Draw?" if description == Engine::DESTINY_DRAW_QUESTION

      code = description >> 20
      Engine.cards.strings(code)[description & 0xFFFFF].presence if code.positive?
    end

    def hidden?(card)
      return false if card[:controller] == @viewer
      return true if [ Query::DECK, Query::HAND, Query::EXTRA ].include?(card[:location])

      card[:position].to_i.anybits?(FACE_DOWN)
    end
  end
end
