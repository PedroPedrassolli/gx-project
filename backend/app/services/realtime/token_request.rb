module Realtime
  class TokenRequest
    TTL_MS = 60 * 60 * 1000

    def initialize(key)
      @key_name, @secret = key.split(":", 2)
    end

    def for_user(user_id, timestamp: (Time.now.to_r * 1000).to_i, nonce: SecureRandom.hex(16))
      capability = JSON.generate(Publisher.channel_for(user_id) => [ "subscribe" ])
      client_id = user_id.to_s
      text = [ @key_name, TTL_MS, capability, client_id, timestamp, nonce ].map { |field| "#{field}\n" }.join
      mac = Base64.strict_encode64(OpenSSL::HMAC.digest("SHA256", @secret, text))
      { keyName: @key_name, ttl: TTL_MS, capability:, clientId: client_id, timestamp:, nonce:, mac: }
    end
  end
end
