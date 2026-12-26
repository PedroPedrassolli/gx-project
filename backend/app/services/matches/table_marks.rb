module Matches
  class TableMarks
    SPOT = %i[controller location sequence].freeze
    KEPT_NOTES = %w[control note].freeze

    attr_reader :chain, :hints

    def initialize(chain, hints)
      @chain = chain
      @hints = hints
    end

    def follow(events)
      events.each do |event|
        @source = @chain.find { |link| link[:link] == event[:link] }&.dig(:code) if event[:type] == "chain_solving"
        @source = nil if event[:type] == "chain_end"
        @hints = follow_hints(event) + control_note(event, @source || @chain.last&.dig(:code))
        @chain = follow_chain(event)
      end
      self
    end

    private

    def follow_chain(event)
      case event[:type]
      when "chain" then @chain + [ event.slice(:code, :controller, :location, :sequence, :position, :description, :link) ]
      when "chain_negated" then @chain.map { |link| link[:link] == event[:link] ? link.merge(negated: true) : link }
      when "target" then aim(event[:cards])
      when "chain_solved" then @chain.reject { |link| link[:link] == event[:link] }
      when "chain_end" then []
      else @chain
      end
    end

    def aim(cards)
      return @chain if @chain.empty?

      *rest, last = @chain
      [ *rest, last.merge(targets: cards.map { |card| card.slice(*SPOT) }) ]
    end

    def follow_hints(event)
      case event[:type]
      when "hint" then without(event, keep: KEPT_NOTES) + (lasting?(event) ? [ event.slice(*SPOT, :kind, :value) ] : [])
      when "note" then follow_note(event)
      when "move" then moved_notes(event) + without(event[:from])
      else @hints
      end
    end

    def follow_note(event)
      note = { **event.slice(*SPOT), kind: "note", value: event[:value] }
      return @hints + [ note ] if event[:added]

      index = @hints.index(note)
      index ? @hints.reject.with_index { |_note, position| position == index } : @hints
    end

    def moved_notes(event)
      return [] unless on_monsters?(event)

      @hints.select { |hint| hint[:kind] == "note" && same_spot?(hint, event[:from]) }.map { |hint| hint.merge(event[:to].slice(*SPOT)) }
    end

    def control_note(event, source)
      return [] unless source && event[:type] == "move" && on_monsters?(event) && event[:from][:controller] != event[:to][:controller]

      rule = Duel::ControlRule.for(source)
      rule ? [ { **event[:to].slice(*SPOT), kind: "control", value: source, until: rule } ] : []
    end

    def on_monsters?(move) = move.values_at(:from, :to).all? { |place| place[:location] == Duel::Query::MONSTERS }
    def same_spot?(hint, place) = hint.values_at(*SPOT) == place.values_at(*SPOT)
    def without(place, keep: []) = @hints.reject { |hint| keep.exclude?(hint[:kind]) && same_spot?(hint, place) }

    def lasting?(hint)
      return false unless Duel::Events::FIELD.include?(hint[:location])

      hint[:value].positive? || (hint[:kind] == "turn" && Duel::TurnLimits.for(hint[:code]).present?)
    end
  end
end
