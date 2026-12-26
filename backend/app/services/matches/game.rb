module Matches
  class Game
    PASS = ChainRules::PASS
    ENGINE_ORDER = ChainRules::ENGINE_ORDER
    FIRST = ChainRules::FIRST
    OPTIONAL_TRIGGERS = ChainRules::OPTIONAL_TRIGGERS
    MAX_EVENTS = 50
    BOT_TRIES = 50
    BOT_ANSWERS = 500
    SPOT = %i[controller location sequence].freeze
    UNSEEN_EVENTS = %w[chain_solving note].freeze
    KEPT_NOTES = %w[control note].freeze

    def initialize(match, cache: Duel::Session::CACHE)
      @match = match
      decks = match.players.map { |player| player.deck.deep_symbolize_keys }
      @session = Duel::Session.new(id: "match-#{match.id}", seed: match.seed, decks:, cache:,
                                   responses: match.responses.map(&:bytes), destiny_draw: match.destiny_draw, pendulum: match.pendulum)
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
      state.merge!(prompt: @match.prompt&.deep_symbolize_keys, events: events, chain: chain, hints: hints)
      @session.with_engine { |engine| duel_view(engine, team).to_h(**state) }
    end

    private

    def duel_view(engine, team) = Duel::View.new(engine, team, catalog:)

    def catalog = @catalog ||= Catalog::Snapshot.current

    def settle(messages)
      frames = Frames.new if @match.bot
      @bot_moved = false
      @bot_answers = 0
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
      prompt = with_context(prompt, messages) if prompt
      @match.prompt = prompt
      @match.prompt_team = prompt&.fetch(:player)
      prompt
    end

    def with_context(prompt, messages)
      hint = Duel::MessageParser.select_hint(messages, prompt)
      revealed = Duel::Events.revealed(messages, prompt[:player])
      prompt = prompt.merge(hint:) if hint
      revealed.any? ? prompt.merge(revealed:) : prompt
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
        duel_view(engine, team).to_h(**state, prompt: nil, prompt_team: nil, events: events.last(count), chain:, hints:)
      end
      { step:, view: }
    end

    def keep_frame(frames, before)
      frames.add(events.last(@match.events_count - before)) { |count| frame(1 - @match.bot.team, @session.responses.size, count) }
    end

    def events = @match.events.map(&:deep_symbolize_keys)
    def chain = @match.chain.map(&:deep_symbolize_keys)

    def hints = @match.hints.map(&:deep_symbolize_keys)

    def log(all_events)
      return if all_events.empty?

      coded = all_events.each_with_index.map { |event, index| with_codes(event, all_events.drop(index + 1)) }
      links, list = follow_table(coded)
      new_events = coded.reject { |event| UNSEEN_EVENTS.include?(event[:type]) }
      first = @match.events_count
      numbered = new_events.each_with_index.map { |event, index| event.merge(id: first + index + 1) }
      @match.assign_attributes(events: (events + numbered).last(MAX_EVENTS), events_count: first + new_events.size,
                               chain: links, hints: list)
    end

    def follow_table(all_events)
      links = chain
      list = hints
      source = nil
      all_events.each do |event|
        source = links.find { |link| link[:link] == event[:link] }&.dig(:code) if event[:type] == "chain_solving"
        source = nil if event[:type] == "chain_end"
        list = follow_hints(list, event) + control_note(event, source || links.last&.dig(:code))
        links = follow_chain(links, event)
      end
      [ links, list ]
    end

    def control_note(event, source)
      return [] unless source && event[:type] == "move" && taken?(event[:from], event[:to])

      rule = Duel::ControlRule.for(source)
      rule ? [ { **event[:to].slice(*SPOT), kind: "control", value: source, until: rule } ] : []
    end

    def taken?(from, to)
      [ from, to ].all? { |place| place[:location] == Duel::Query::MONSTERS } && from[:controller] != to[:controller]
    end

    def with_codes(event, later = [])
      case event[:type]
      when "attack"
        @session.with_engine do |engine|
          event.merge(attacker: face_up_code(engine, event[:attacker]), target: (face_up_code(engine, event[:target]) if event[:target]))
        end
      when "target", "selected"
        @session.with_engine { |engine| event.merge(cards: event[:cards].map { |card| chosen_code(engine, card, later) }) }
      when "hint" then @session.with_engine { |engine| chosen_code(engine, event, later) }
      else event
      end
    end

    def chosen_code(engine, card, later)
      attached = card[:location].anybits?(Duel::Query::OVERLAY)
      spot = card.slice(*SPOT, *(:position if attached))
      moved = later.find { |event| event[:type] == "move" && event[:from].slice(*spot.keys) == spot }
      code = moved ? moved[:code] : code_at(engine, card, attached)
      code ? card.merge(code:) : card
    end

    def code_at(engine, card, attached)
      return engine.query_location(card[:controller], card[:location])[card[:sequence]]&.dig(:code) unless attached

      engine.query_location(card[:controller], Duel::Query::MONSTERS)[card[:sequence]]&.dig(:overlay, card[:position])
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

    def follow_hints(list, event)
      case event[:type]
      when "hint" then without(list, event, keep: KEPT_NOTES) + (lasting?(event) ? [ event.slice(*SPOT, :kind, :value) ] : [])
      when "note" then follow_note(list, event)
      when "move" then moved_notes(list, event) + without(list, event[:from])
      else list
      end
    end

    def follow_note(list, event)
      note = { **event.slice(*SPOT), kind: "note", value: event[:value] }
      return list + [ note ] if event[:added]

      index = list.index(note)
      index ? list.reject.with_index { |_note, position| position == index } : list
    end

    def moved_notes(list, event)
      return [] unless [ event[:from], event[:to] ].all? { |place| place[:location] == Duel::Query::MONSTERS }

      list.select { |hint| hint[:kind] == "note" && hint.values_at(*SPOT) == event[:from].values_at(*SPOT) }
          .map { |hint| hint.merge(event[:to].slice(*SPOT)) }
    end

    def without(list, place, keep: [])
      list.reject { |hint| keep.exclude?(hint[:kind]) && hint.values_at(*SPOT) == place.values_at(*SPOT) }
    end

    def lasting?(hint)
      return false unless Duel::Events::FIELD.include?(hint[:location])

      hint[:value].positive? || (hint[:kind] == "turn" && Duel::TurnLimits.for(hint[:code]).present?)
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
      return bot_gives_up(team, prompt) if (@bot_answers += 1) > BOT_ANSWERS

      table = @session.with_engine { |engine| Bots::Glance.view(engine, team, prompt:, events:, **moment) }
      choice = bot(team).choose(table)
      @bot_moved = true
      BOT_TRIES.times do
        return answer(team, Duel::ResponseEncoder.encode(prompt[:type], choice))
      rescue Duel::ResponseEncoder::InvalidChoice, Duel::Session::InvalidResponse
        choice = bot(team).guess(table[:prompt])
      end
      bot_gives_up(team, prompt)
    end

    def moment = { turn: @match.turn, turn_team: @match.turn_team, phase: Duel::View.phase_name(@match.phase) }

    def bot(team)
      @bots ||= {}
      @bots[team] ||= begin
        player = @match.players.find { |item| item.team == team }
        deck = player.deck.deep_symbolize_keys
        character = Characters::Roster.find(player.character)
        options = { team:, skill: character&.skill || 3, random: Random.new(@match.seed.first + @match.responses.size),
                    codes: deck[:main] + deck[:extra] }
        character&.rehearses ? Bots::Planner.new(session: @session, **options) : Bots::Player.new(**options)
      end
    end

    def bot_gives_up(team, prompt)
      Rails.logger.error("Partida #{@match.id}: o computador desistiu na pergunta #{prompt[:type]}.")
      @match.assign_attributes(status: "finished", winner_team: 1 - team, finish_reason: "surrender", finished_at: Time.current,
                               deadline_at: nil, prompt: nil, prompt_team: nil)
      nil
    end

    def automatic(prompt) = ChainRules.new(seats, chain).answer(prompt)

    def seats
      @match.players.to_h do |player|
        [ player.team, ChainRules::Seat.new(chain_mode: player.chain_mode, self_chain: player.self_chain,
                                            choose_order: player.choose_order, bot: player.character.present?) ]
      end
    end

    def finish(win)
      @match.assign_attributes(status: "finished", winner_team: (win[:player] unless win[:player] == 2), finish_reason: "duel",
                               win_reason: win[:reason], finished_at: Time.current, deadline_at: nil)
    end
  end
end
