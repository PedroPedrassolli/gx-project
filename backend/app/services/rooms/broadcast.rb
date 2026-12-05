module Rooms
  module Broadcast
    def self.update(room_id)
      room = Room.includes(players: :user).find(room_id)
      Realtime::Publisher.broadcast(room.players.map(&:user_id), "room.updated") { |user_id| View.seen_by(room, user_id) }
      room
    end
  end
end
