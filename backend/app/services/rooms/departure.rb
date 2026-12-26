module Rooms
  class Departure
    class Taken < StandardError; end

    def self.call(player)
      room = player.room
      if room.owner_id == player.user_id
        members = room.players.pluck(:user_id) - [ player.user_id ]
        room.destroy!
        Realtime::Publisher.broadcast(members, "room.closed") { { code: room.code } }
      else
        player.destroy!
        Opening.new(room).reset!
        Broadcast.update(room.id)
      end
    end

    def self.leave(user)
      player = user.reload_room_player
      call(player) if player&.room&.waiting?
    end

    def self.of(user, replace:)
      player = user.room_player
      return unless player

      if player.room.idle?
        player.room.destroy!
      else
        raise Taken, "Você já está na sala #{player.room.code}." unless replace

        call(player)
      end
      user.reload_room_player
    end
  end
end
