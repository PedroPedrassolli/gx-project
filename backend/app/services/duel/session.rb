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
      @version = @responses.reduce("") { |version, response| next_version(version, response) }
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
      engine = @cache.take(@id, @version) || rebuild
      engine.respond(response)
      messages = engine.advance
      if messages.first&.type == MessageParser::RETRY
        @cache.put(@id, @version, engine)
        raise InvalidResponse, "a engine recusou a resposta"
      end

      @responses << response
      @version = next_version(@version, response)
      keep(engine, messages)
    end

    def finished? = @finished

    def with_engine
      engine = @cache.take(@id, @version) || rebuild
      yield engine
    ensure
      @cache.put(@id, @version, engine) if engine
    end

    def rehearse(team)
      Arena.open do
        engine, messages = replayed
        engine.hide_from(team)
        Arena.save
        yield engine, messages
      end
    end

    private

    def next_version(version, response) = Digest::SHA256.digest(version + response)

    def rebuild = replayed.first

    def replayed
      engine = Engine.new(seed: @seed, decks: @decks, **@rules).start
      messages = engine.advance
      @responses.each do |response|
        engine.respond(response)
        messages = engine.advance
      end
      [ engine, messages ]
    end

    def keep(engine, messages)
      win = messages.index { |message| message.type == MessageParser::WIN }
      @finished = !win.nil?
      @cache.put(@id, @version, engine)
      win ? messages[..win] : messages
    end
  end
end
