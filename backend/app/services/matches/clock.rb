module Matches
  module Clock
    DECISIONS = { 30 => 120, 60 => 240, 90 => 300, 180 => 600 }.freeze
    DUELS = [ 20, 40, 60, 90 ].freeze

    module_function

    def deadline(now, turn_player:, bank:, decision:)
      return if decision.nil?

      now + (turn_player ? [ decision, bank ].min : decision).seconds
    end

    def turn_bank(decision) = decision ? DECISIONS.fetch(decision) : 0
  end
end
