module Characters
  class Challenge
    class Refused < StandardError; end
    def initialize(user, character, deck, replace: false)
      @user = user
      @character = character
      @deck = deck
      @replace = replace
    end

    def call
      match = Match.transaction { create_match }
      Matches::Cleanup.call
      Rooms::Cleanup.call
      match
    end

    private

    def create_match
      @user.lock!
      check!
      Rooms::Departure.of(@user, replace: @replace)
      match = Match.create!(mode: "1x1", banlist: false, destiny_draw: true, decision_seconds: nil, duel_minutes: nil, turn_time_left: 0,
                            seed: Array.new(4) { SecureRandom.random_number(2**63) }, started_at: Time.current)
      player, bot = [ 0, 1 ].shuffle(random: SecureRandom)
      match.players.create!(user: @user, team: player, seat: player, deck: Decks::Snapshot.of(@deck))
      match.players.create!(character: @character.id, team: bot, seat: bot, deck: bot_deck)
      Matches::Game.new(match).start!
      match
    end

    def check!
      raise Refused, "Vença #{Roster.before(@character).name} para liberar #{@character.name}." unless Progress.new(@user).unlocked?(@character)
      raise Refused, "Termine o duelo que está em andamento antes de começar outro." if Match.current_for(@user)

      errors = Decks::Validator.for(@deck, banlist: false).errors
      raise Refused, "Esse deck não vale: #{errors.first}" if errors.any?
    end

    def bot_deck
      codes = Card.where(name: @character.deck.card_names).pluck(:name, :engine_code).to_h
      expand = ->(cards) { cards.flat_map { |name, copies| [ codes.fetch(name) ] * copies } }
      { main: expand.call(@character.deck.main).shuffle(random: SecureRandom), extra: expand.call(@character.deck.extra), destiny: [] }
    end
  end
end
