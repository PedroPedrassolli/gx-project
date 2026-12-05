module Duel
  class Session
    class InvalidResponse < StandardError; end
    CACHE = EngineCache.new(32)

    attr_reader :responses

    def initialize(id:, seed:, decks:, responses: [], cache: CACHE, **rules)
      @id = id
      @seed = seed
      @decks = decks
      @responses = responses.dup
      @cache = cache
      @rules = rules
      @finished = false
    end

    def start
      raise ArgumentError, "o duelo já começou" if @responses.any?

      engine = Engine.new(seed: @seed, decks: @decks, **@rules).start
      keep(engine, engine.advance)
    end

    def respond(response)
      engine = @cache.take(@id, version) || rebuild
      engine.respond(response)
      messages = engine.advance
      if messages.first&.type == MessageParser::RETRY
        @cache.put(@id, version, engine)
        raise InvalidResponse, "a engine recusou a resposta"
      end

      @responses << response
      keep(engine, messages)
    end

    def finished? = @finished

    def with_engine
      engine = @cache.take(@id, version) || rebuild
      yield engine
    ensure
      @cache.put(@id, version, engine) if engine
    end

    private

    def version
      Digest::SHA256.digest(@responses.map { |response| [ response.bytesize ].pack("L<") + response }.join)
    end

    def rebuild
      engine = Engine.new(seed: @seed, decks: @decks, **@rules).start
      @responses.each do |response|
        engine.advance
        engine.respond(response)
      end
      engine.advance
      engine
    end

    def keep(engine, messages)
      win = messages.index { |message| message.type == MessageParser::WIN }
      @finished = !win.nil?
      @finished ? engine.close : @cache.put(@id, version, engine)
      win ? messages[..win] : messages
    end
  end
end
