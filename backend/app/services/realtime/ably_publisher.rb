require "net/http"

module Realtime
  class AblyPublisher
    class Error < StandardError; end
    HOST = "main.realtime.ably.net".freeze
    CLIENT_ID = "gx-project-server".freeze
    CONNECTION = :ably_connection

    def initialize(key)
      @key_name, @secret = key.split(":", 2)
    end

    def publish(user_id:, event:, data:)
      request = Net::HTTP::Post.new("/channels/#{ERB::Util.url_encode(Publisher.channel_for(user_id))}/messages",
                                    "Content-Type" => "application/json")
      request.basic_auth(@key_name, @secret)
      request["X-Ably-ClientId"] = Base64.strict_encode64(CLIENT_ID)
      request.body = JSON.generate(name: event, data:)
      response = deliver(request)
      raise Error, "o Ably respondeu #{response.code}#{reason(response)}" unless response.is_a?(Net::HTTPSuccess)
    rescue Net::OpenTimeout, Net::ReadTimeout, SocketError, SystemCallError, OpenSSL::SSL::SSLError, IOError => error
      raise Error, "sem conexão com o Ably (#{error.class})"
    end

    private

    def deliver(request)
      connection.request(request)
    rescue IOError, Errno::ECONNRESET, Errno::EPIPE
      Thread.current[CONNECTION] = nil
      connection.request(request)
    end

    def connection
      Thread.current[CONNECTION] ||= Net::HTTP.new(HOST, 443).tap do |http|
        http.use_ssl = true
        http.open_timeout = 2
        http.read_timeout = 5
        http.keep_alive_timeout = 30
        http.start
      end
    end

    def reason(response)
      error = JSON.parse(response.body.to_s)["error"]
      error ? " (#{error["code"]}: #{error["message"]})" : ""
    rescue JSON::ParserError
      ""
    end
  end
end
