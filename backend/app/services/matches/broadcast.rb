module Matches
  module Broadcast
    def self.ended(match)
      Realtime::Publisher.broadcast(match.players.filter_map(&:user_id), "duel.ended") { { id: match.id } }
    end
  end
end
