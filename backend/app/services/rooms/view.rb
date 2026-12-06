module Rooms
  module View
    def self.seen_by(room, viewer_id)
      seat = room.players.find { |player| player.user_id == viewer_id }&.seat
      room.slice(:code, :public, :mode, :banlist, :destiny_draw, :status, :owner_id)
          .merge(seats: room.seats, players: players(room, viewer_id), match_id: dueling_match_id(room), expires_at: room.expires_at,
                 opening: Opening.new(room).view(seat)).compact
          .merge(room.slice(:decision_seconds, :duel_minutes))
    end

    def self.players(room, viewer_id)
      avatars = Accounts::Avatars.for_users(room.players.map(&:user))
      room.players.map do |player|
        { seat: player.seat, user_id: player.user_id, nickname: player.user.nickname, avatar: avatars[player.user_id], ready: player.ready,
          deck_chosen: player.deck_id.present?, deck_id: (player.deck_id if player.user_id == viewer_id) }.compact
      end
    end

    def self.dueling_match_id(room)
      room.matches.where(status: "dueling").pick(:id) unless room.waiting?
    end

    def self.summary(room, players, owner_avatar)
      { code: room.code, owner: room.owner.nickname, owner_avatar:, players:, seats: room.seats,
        banlist: room.banlist, destiny_draw: room.destiny_draw, decision_seconds: room.decision_seconds, duel_minutes: room.duel_minutes }
    end
  end
end
