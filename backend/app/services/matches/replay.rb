module Matches
  class Replay
    def initialize(match)
      @match = match
    end

    def turns = @match.turn

    def frames(team, turn)
      cache = Duel::EngineCache.new(1)
      copy = Match.new(@match.slice(:seed, :destiny_draw, :started_at))
      @match.players.each { |player| copy.players.build(player.slice(:team, :seat, :user_id, :deck)) }
      Game.new(copy, cache:).replay(team, @match.responses.map(&:bytes), turn)
    ensure
      cache.clear
    end
  end
end
