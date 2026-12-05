module Matches
  class Start
    def initialize(room, first_seat: nil)
      @room = room
      @first_seat = first_seat
    end

    def call
      started = Room.transaction do
        @room.lock!
        players = @room.players.to_a
        next unless ready?(players)

        decks = Deck.includes(:user, :deck_cards).where(id: players.map(&:deck_id)).index_by(&:id)
        next unless decks_still_valid?(players, decks)

        create_match(players, decks)
      end
      if started
        Cleanup.call
        Rooms::Cleanup.call
      end
      started
    end

    private

    def ready?(players) = @room.waiting? && players.size == @room.seats && players.all? { |player| player.ready && player.deck_id }

    def decks_still_valid?(players, decks)
      invalid = players.reject { |player| Decks::Validator.for(decks.fetch(player.deck_id), banlist: @room.banlist).valid? }
      invalid.each { |player| player.update!(ready: false) }
      invalid.empty?
    end

    def create_match(players, decks)
      match = Match.create!(room: @room, mode: @room.mode, banlist: @room.banlist, destiny_draw: @room.destiny_draw,
                            decision_seconds: @room.decision_seconds, duel_minutes: @room.duel_minutes,
                            turn_time_left: Clock.turn_bank(@room.decision_seconds),
                            seed: Array.new(4) { SecureRandom.random_number(2**63) }, started_at: Time.current)
      in_turn_order(players).each_with_index do |player, team|
        match.players.create!(user_id: player.user_id, seat: player.seat, team:, deck: Decks::Snapshot.of(decks.fetch(player.deck_id)))
      end
      @room.update!(status: "dueling", hands: {}, last_hands: nil, chooser_seat: nil)
      Game.new(match).start!
      match
    end

    def in_turn_order(players)
      return players.shuffle(random: SecureRandom) unless @first_seat

      players.sort_by { |player| player.seat == @first_seat ? 0 : 1 }
    end
  end
end
