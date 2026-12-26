module Matches
  module Forfeit
    def self.call(user)
      match = Match.current_for(user)
      return unless match

      Match.transaction do
        match.lock!
        next unless match.dueling?

        Game.new(match).surrender!(match.players.find { |player| player.user_id == user.id }.team)
        Broadcast.ended(match)
      end
    end
  end
end
