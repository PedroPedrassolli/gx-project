module Matches
  class Game
    PASS = [ -1 ].pack("l<")
    ENGINE_ORDER = Duel::ResponseEncoder.encode(:sort_chain, {})
    MAX_EVENTS = 50
    BOT_TRIES = 50

    def initialize(match, cache: Duel::Session::CACHE)
      @match = match
      decks = match.players.map { |player| player.deck.deep_symbolize_keys }
      @session = Duel::Session.new(id: "match-#{match.id}", seed: match.seed, decks:, cache:,
                                   responses: match.responses.map(&:bytes), destiny_draw: match.destiny_draw)
    end

    class NotYourTurn < StandardError; end
    def start!
      settle(@session.start)
    end

    def respond!(team, choice)
      raise NotYourTurn, "Não é a sua vez." unless @match.dueling? && @match.prompt_team == team

      spend_turn_time(team)
      settle(answer(team, Duel::ResponseEncoder.encode(@match.prompt["type"], choice)))
    end

    def expired?(now = Time.current)
      @match.dueling? && ((@match.deadline_at && now > @match.deadline_at) || (@match.ends_at && now > @match.ends_at))
    end

    def expire!(now = Time.current)
      return false unless expired?(now)

      if @match.deadline_at && now > @match.deadline_at
        close(winner: 1 - @match.prompt_team, reason: "timeout")
      else
        lp = @session.with_engine { |engine| engine.query_field.map { |side| side[:lp] } }
        close(winner: (lp.index(lp.max) unless lp.uniq.size == 1), reason: "time_limit")
      end
      true
    end

    def surrender!(team)
      raise NotYourTurn, "O duelo já acabou." unless @match.dueling?

      close(winner: 1 - team, reason: "surrender")
    end

    def cancel!
      raise NotYourTurn, "O duelo já acabou." unless @match.dueling?

      @match.update!(status: "finished", winner_team: nil, finish_reason: "admin", finished_at: Time.current,
                     prompt: nil, prompt_team: nil, deadline_at: nil)
      reopen_room
    end

    def replay(team, responses, turn)
      frames = []
      going = replay_step(@session.start, team, turn, frames, 0)
      responses.each_with_index do |bytes, index|
        break unless going

        going = replay_step(@session.respond(bytes), team, turn, frames, index + 1)
      end
      frames
    end

    def view(team)
      state = @match.slice(:turn, :turn_team, :phase, :prompt_team).symbolize_keys
      state.merge!(prompt: @match.prompt&.deep_symbolize_keys, events: events, chain: chain)
      @session.with_engine { |engine| Duel::View.new(engine, team).to_h(**state) }
    end

    private

    def settle(messages)
      frames = Frames.new if @match.bot
      @bot_moved = false
      loop do
        before = @match.events_count
        prompt = record(messages)
        keep_frame(frames, before) if frames && @bot_moved
        messages = reply(prompt)
        break unless messages
      end
      @match.frames = frames.list if frames
      start_clock if @match.dueling?
      @match.save!
      return if @match.dueling?

      reward
      reopen_room
    end

    def start_clock
      now = Time.current
      @match.prompt_at = now
      @match.deadline_at = Clock.deadline(now, turn_player: @match.prompt_team == @match.turn_team, bank: @match.turn_time_left,
                                                decision: @match.decision_seconds)
    end

    def spend_turn_time(team)
      return unless team == @match.turn_team && @match.prompt_at

      @match.turn_time_left = [ @match.turn_time_left - (Time.current - @match.prompt_at).to_i, 0 ].max
    end

    def close(winner:, reason:)
      @match.update!(status: "finished", winner_team: winner, finish_reason: reason, finished_at: Time.current,
                     prompt: nil, prompt_team: nil, deadline_at: nil)
      reward
      reopen_room
    end

    def reward
      field = @session.with_engine { |engine| engine.query_field }
      Economy::DuelRewards.new(@match, field).call
      Characters::Victory.new(@match).call
      PlayerRecord.count!(@match)
    end

    def reopen_room
      room = @match.room
      return unless room&.status == "dueling"

      room.update!(status: "waiting")
      room.players.update_all(ready: false)
    end

    def answer(team, bytes)
      messages = @session.respond(bytes)
      @match.responses.build(seq: @session.responses.size - 1, team:, bytes:)
      messages
    end

    def record(messages)
      log(Duel::Events.from(messages))
      count(messages)
      messages.each do |message|
        case message.type
        when Duel::MessageParser::NEW_TURN then new_turn(message)
        when Duel::MessageParser::NEW_PHASE then @match.phase = message.payload.unpack1("S<")
        when Duel::MessageParser::WIN then finish(Duel::MessageParser.win(message))
        end
      end
      prompt = Duel::MessageParser.prompt(messages.last) unless @session.finished?
      hint = Duel::MessageParser.select_hint(messages, prompt) if prompt
      prompt = prompt.merge(hint:) if hint
      @match.prompt = prompt
      @match.prompt_team = prompt&.fetch(:player)
      prompt
    end

    def count(messages)
      stats = Duel::Stats.new(@match.stats).update(messages)
      @session.with_engine do |engine|
        2.times { |team| stats.sample(team, engine.query_location(team, Duel::Query::MONSTERS)) }
      end
      @match.stats = stats.to_h
    end

    def replay_step(messages, team, turn, frames, step)
      before = @match.events_count
      record(messages)
      return false if @match.turn > turn

      frames << frame(team, step, @match.events_count - before) if @match.turn == turn && @match.events_count > before
      true
    end

    def frame(team, step, count)
      state = @match.slice(:turn, :turn_team, :phase).symbolize_keys
      view = @session.with_engine do |engine|
        Duel::View.new(engine, team).to_h(**state, prompt: nil, prompt_team: nil, events: events.last(count), chain:)
      end
      { step:, view: }
    end

    def keep_frame(frames, before)
      frames.add(events.last(@match.events_count - before)) { |count| frame(1 - @match.bot.team, @session.responses.size, count) }
    end

    def events = @match.events.map(&:deep_symbolize_keys)
    def chain = @match.chain.map(&:deep_symbolize_keys)

    def log(new_events)
      return if new_events.empty?

      first = @match.events_count
      numbered = new_events.each_with_index.map do |event, index|
        with_codes(event, new_events.drop(index + 1)).merge(id: first + index + 1)
      end
      @match.assign_attributes(events: (events + numbered).last(MAX_EVENTS), events_count: first + new_events.size,
                               chain: new_events.reduce(chain) { |links, event| follow_chain(links, event) })
    end

    def with_codes(event, later = [])
      case event[:type]
      when "attack"
        @session.with_engine do |engine|
          event.merge(attacker: face_up_code(engine, event[:attacker]), target: (face_up_code(engine, event[:target]) if event[:target]))
        end
      when "target", "selected"
        @session.with_engine { |engine| event.merge(cards: event[:cards].map { |card| chosen_code(engine, card, later) }) }
      else event
      end
    end

    def chosen_code(engine, card, later)
      spot = card.slice(:controller, :location, :sequence)
      moved = later.find { |event| event[:type] == "move" && event[:from].slice(*spot.keys) == spot }
      code = moved ? moved[:code] : engine.query_location(card[:controller], card[:location])[card[:sequence]]&.dig(:code)
      code ? card.merge(code:) : card
    end

    def face_up_code(engine, place)
      card = engine.query_location(place[:controller], Duel::Query::MONSTERS)[place[:sequence]]
      card && card[:position].anybits?(Duel::Events::FACE_UP) ? place.merge(card.slice(:code, :position)) : place
    end

    def follow_chain(links, event)
      case event[:type]
      when "chain" then links + [ event.slice(:code, :controller, :location, :sequence, :position, :description, :link) ]
      when "chain_negated" then links.map { |link| link[:link] == event[:link] ? link.merge(negated: true) : link }
      when "target" then aim(links, event[:cards])
      when "chain_solved" then links.reject { |link| link[:link] == event[:link] }
      when "chain_end" then []
      else links
      end
    end

    def aim(links, cards)
      return links if links.empty?

      *rest, last = links
      [ *rest, last.merge(targets: cards.map { |card| card.slice(:controller, :location, :sequence) }) ]
    end

    def new_turn(message)
      @match.turn += 1
      @match.turn_team = message.payload.getbyte(0)
      @match.turn_time_left = Clock.turn_bank(@match.decision_seconds)
    end

    def reply(prompt)
      bytes = automatic(prompt)
      return answer(prompt[:player], bytes) if bytes

      bot_reply(prompt) if prompt && bot?(prompt[:player])
    end

    def bot?(team) = @match.players.any? { |player| player.team == team && player.character.present? }

    def bot_reply(prompt)
      team = prompt[:player]
      table = view(team)
      choice = bot(team).choose(table)
      @bot_moved = true
      BOT_TRIES.times do
        return answer(team, Duel::ResponseEncoder.encode(prompt[:type], choice))
      rescue Duel::ResponseEncoder::InvalidChoice, Duel::Session::InvalidResponse
        choice = bot(team).guess(table[:prompt])
      end
      bot_gives_up(team, prompt)
    end

    def bot(team)
      @bots ||= {}
      @bots[team] ||= begin
        player = @match.players.find { |item| item.team == team }
        deck = player.deck.deep_symbolize_keys
        Bots::Player.new(team:, skill: Characters::Roster.find(player.character)&.skill || 3,
                         random: Random.new(@match.seed.first + @match.responses.size), codes: deck[:main] + deck[:extra])
      end
    end

    def bot_gives_up(team, prompt)
      Rails.logger.error("Partida #{@match.id}: o computador desistiu na pergunta #{prompt[:type]}.")
      @match.assign_attributes(status: "finished", winner_team: 1 - team, finish_reason: "surrender", finished_at: Time.current,
                               deadline_at: nil, prompt: nil, prompt_team: nil)
      nil
    end

    def automatic(prompt)
      case prompt&.fetch(:type)
      when :select_chain then PASS if pass_chain?(prompt)
      when :select_place then AutoPlace.pick(prompt)
      when :sort_chain then ENGINE_ORDER unless chooses_order?(prompt[:player])
      end
    end

    def chooses_order?(team) = @match.players.find { |player| player.team == team }&.choose_order

    def pass_chain?(prompt)
      return false if prompt[:forced]

      team = prompt[:player]
      case chain_mode(team)
      when "always" then false
      when "never" then true
      else prompt[:chains].empty? || (!bot?(team) && (prompt[:spe_count].to_i.zero? || own_link?(team)))
      end
    end

    def own_link?(team)
      chain.last&.dig(:controller) == team && !@match.players.find { |player| player.team == team }&.self_chain
    end

    def chain_mode(team) = @match.players.find { |player| player.team == team }&.chain_mode

    def finish(win)
      @match.assign_attributes(status: "finished", winner_team: (win[:player] unless win[:player] == 2), finish_reason: "duel",
                               win_reason: win[:reason], finished_at: Time.current, deadline_at: nil)
    end
  end
end
