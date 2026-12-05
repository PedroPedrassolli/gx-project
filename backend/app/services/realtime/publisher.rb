module Realtime
  module Publisher
    def self.channel_for(user_id)
      raise ArgumentError, "id de jogador inválido: #{user_id.inspect}" unless user_id.to_s.match?(/\A[\w-]+\z/)

      "private:user:#{user_id}"
    end

    def self.current
      @current ||= build(ENV["ABLY_API_KEY"])
    end

    def self.build(key) = key.present? ? AblyPublisher.new(key) : MemoryPublisher.new

    def self.broadcast(user_ids, event, &data)
      ActiveRecord.after_all_transactions_commit do
        user_ids.each { |user_id| current.publish(user_id:, event:, data: data.call(user_id)) }
      rescue AblyPublisher::Error => error
        Rails.logger.warn("#{event} não saiu: #{error.message}")
      end
    end
  end
end
