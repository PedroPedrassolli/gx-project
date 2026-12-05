require "digest"

module Duel
  class BotMatch
    MAX_RESPONSES = 3000

    Result = Data.define(:winner, :reason, :turns, :responses, :digest, :errors, :draws, :questions)

    def initialize(seed:, decks:, destiny: [ true, true ], **options)
      @seed = seed
      @decks = decks
      @destiny = destiny
      @options = options
    end

    def play
      engine = Engine.new(seed: @seed, decks: @decks, **@options).start
      bots = @destiny.map { |answer| TestBot.new(destiny: answer) }
      digest = Digest::SHA256.new
      responses = []
      draws = []
      questions = []
      turns = 0
      win = nil
      loop do
        messages = engine.advance
        messages.each do |message|
          digest << message.type.chr << message.payload
          bots.each { |bot| bot.observe(message) }
          turns += 1 if message.type == MessageParser::NEW_TURN
          draws << [ turns, *MessageParser.draw(message).values_at(:player, :cards) ] if message.type == MessageParser::DRAW
        end
        raise "resposta inválida depois de #{responses.size} respostas" if messages.any? { |message| message.type == MessageParser::RETRY }

        win_message = messages.find { |message| message.type == MessageParser::WIN }
        win = MessageParser.win(win_message) if win_message
        break if win || engine.finished? || responses.size >= MAX_RESPONSES

        prompt = MessageParser.prompt(messages.last)
        questions << [ turns, prompt[:player], prompt[:description] ] if prompt[:type] == :select_yesno
        response = bots.fetch(prompt[:player]).answer(prompt)
        engine.respond(response)
        responses << response
      end
      Result.new(winner: win&.fetch(:player), reason: win&.fetch(:reason), turns:, responses:,
                 digest: digest.hexdigest, errors: engine.errors, draws:, questions:)
    ensure
      engine&.close
    end

    def replay(responses)
      engine = Engine.new(seed: @seed, decks: @decks, **@options).start
      digest = Digest::SHA256.new
      responses.each do |response|
        engine.advance.each { |message| digest << message.type.chr << message.payload }
        engine.respond(response)
      end
      engine.advance.each { |message| digest << message.type.chr << message.payload }
      digest.hexdigest
    ensure
      engine&.close
    end
  end
end
