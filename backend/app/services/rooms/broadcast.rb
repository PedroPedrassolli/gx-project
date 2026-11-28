module Rooms
  module Broadcast
    def self.update(room_id)
      room = Room.includes(players: :user).find(room_id)
      publish(room.players.map(&:user_id), "room.updated") { |user_id| View.seen_by(room, user_id) }
      room
    end

    def self.publish(user_ids, event, &data)
      ActiveRecord.after_all_transactions_commit do
        user_ids.each { |user_id| Realtime::Publisher.current.publish(user_id:, event:, data: data.call(user_id)) }
      rescue Realtime::AblyPublisher::Error => error
        Rails.logger.warn("#{event} não saiu: #{error.message}")
      end
    end
  end
end
