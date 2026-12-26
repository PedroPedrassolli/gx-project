module Bots
  class TurnRun
    MAX_ANSWERS = 1000
    WIN = 1_000_000
    MOMENTS = [ *Duel::Events::SUMMONS.keys, Duel::Events::CHAINING, Duel::Events::CHAIN_SOLVED, Duel::Events::ATTACK ].freeze
    AUTOMATIC = Matches::ChainRules.new({}, [])

    def initialize(engine, messages, rehearsal, daring:, turn:, phase:)
      @engine = engine
      @messages = messages
      @last_moment = messages.reverse.find { |message| MOMENTS.include?(message.type) }
      @team = @turn_team = rehearsal.team
      @first_turn = @turn = turn
      @phase = phase
      @answers = 0
      options = { random: rehearsal.random, codes: rehearsal.codes }
      @rules = rehearsal.rules(@team)
      @me = TrialPlayer.new(rules: @rules, daring:, **options)
      @rival = QuietRival.new(rules: rehearsal.rules(1 - @team), **options)
    end

    def play(opening)
      opening = opening.dup
      steps = []
      while (prompt = next_question)
        mine = prompt[:player] == @team && @turn == @first_turn
        battle = @phase == "battle"
        choice = answer(prompt, mine && !battle ? planned(opening, prompt) : nil)
        break unless choice

        move = battle ? nil : Move.new(prompt, choice, @team)
        steps << Rehearsal::Step.new(question: Rehearsal.question(prompt, @team), move:, choice:) if mine
      end
      Result.new(score:, steps:)
    end

    Result = Rehearsal::Result

    private

    def next_question
      until over?
        prompt = Duel::MessageParser.prompt(@messages.last)
        automatic = AUTOMATIC.answer(prompt)
        return prompt.merge(hint: Duel::MessageParser.select_hint(@messages, prompt)) unless automatic

        respond(automatic)
      end
    end

    def over? = @winner || @turn > @first_turn + 1 || @answers >= MAX_ANSWERS

    def planned(opening, prompt)
      while (move = opening.first)
        return if move.command? && !Move.command?(prompt)

        opening.shift
        return if move == Move::ANYTHING

        choice = move.in(prompt)
        return choice if choice
      end
    end

    def answer(prompt, choice)
      view = nil
      Matches::Game::BOT_TRIES.times do |try|
        unless choice
          view ||= Glance.view(@engine, prompt[:player], turn: @turn, turn_team: @turn_team, phase: @phase, prompt:, events: Duel::Events.from([ @last_moment ].compact))
          choice = try < 3 ? player(prompt).choose(view) : @me.public_send(prompt[:type], prompt)
        end
        return choice if respond(Duel::ResponseEncoder.encode(prompt[:type], choice))

        choice = nil
      rescue Duel::ResponseEncoder::InvalidChoice
        choice = nil
      end
      nil
    end

    def player(prompt)
      return @rival if prompt[:player] != @team

      @turn_team == @team ? @me : @rules
    end

    def respond(bytes)
      @answers += 1
      @engine.respond(bytes)
      messages = @engine.advance
      return false if messages.last&.type == Duel::MessageParser::RETRY

      @messages = messages
      messages.each { |message| follow(message) }
      true
    end

    def follow(message)
      case message.type
      when Duel::MessageParser::NEW_TURN
        @turn += 1
        @turn_team = message.payload.getbyte(0)
      when Duel::MessageParser::NEW_PHASE then @phase = Duel::View.phase_name(message.payload.unpack1("S<"))
      when *MOMENTS then @last_moment = message
      when Duel::MessageParser::WIN then @winner = Duel::MessageParser.win(message)[:player]
      end
    end

    def score
      return @winner == @team ? WIN - @turn : -WIN if @winner

      TableScore.call(@engine, @team)
    end
  end
end
