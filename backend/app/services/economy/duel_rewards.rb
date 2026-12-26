module Economy
  class DuelRewards
    LEVEL_UP_DP = 100
    ZONE = "America/Sao_Paulo"

    def initialize(match, field)
      @match = match
      @field = field
      @duel = Duel::Stats.new(match.stats)
      @challenges = ChallengeProgress.new(match)
    end

    def call
      players = @match.players.select(&:user_id)
      users = User.where(id: players.map(&:user_id)).index_by(&:id)
      players.each do |player|
        user = users[player.user_id]
        next unless user

        opponent = players.find { |other| other.team != player.team }
        reward(player, user, opponent && users[opponent.user_id])
      end
    end

    private

    def reward(player, user, opponent)
      stats = stats(player, user, opponent)
      progress = @challenges.complete(player, user, stats)
      challenges = progress[:new].map { |number| { number:, label: Challenges.label(number) } }
      lines = BonusCalculator.lines(stats.merge(challenges: progress[:total]))
      farm = AntiFarm.apply(lines.sum { |line| line[:dp] }, short: short? && challenges.empty?, earned_today: earned_today(user))
      missions = missions(player, user, stats[:result])
      player.update!(rewards: { lines:, cuts: farm[:cuts], challenges:, missions:, **credit(user, farm[:total]) })
    end

    def credit(user, total)
      Ledger.post!(user, total, reason: "duel", key: "partida:#{@match.id}", ref: @match)
      daily = DailyMissions.new(user, @match.finished_at.to_date).award(@match)
      level_ups = level_up(user)
      { daily:, level_ups:, total: total + (daily + level_ups).sum { |line| line[:dp] }, level: user.level, balance: Ledger.balance(user) }
    end

    def stats(player, user, opponent)
      side = @field[player.team]
      duel = @duel.team(player.team)
      result = if @match.winner_team.nil? then :draw elsif @match.winner_team == player.team then :win else :loss end
      { result:, turns: @match.turn, level: user.level, opponent_level: opponent&.level || 1,
        engine_win: @match.finish_reason == "duel", win_reason: @match.win_reason, lp: side[:lp], deck: side[:deck],
        opponent_turn: @match.turn_team != player.team, duel:, character: character(player), **card_names(duel) }
    end

    def missions(player, user, result)
      counts = result == :win && !short?
      PlayerRecord.count_mission!(user, result:, counts:)
      return [] unless counts

      player.update!(mission_win: true)
      Missions.new(user).award(@match)
    end

    def card_names(duel)
      codes = [ *duel["summoned"], *duel["used"], duel["finisher"] ].compact
      watched = BonusCalculator::CARD_NAMES + Challenges::CARD_NAMES
      cards = Card.where(engine_code: codes, name: watched)
      names = cards.to_h { |card| [ card.engine_code, card.name ] }
      { summoned: names.values_at(*duel["summoned"]).compact, used: names.values_at(*duel["used"]).compact, finisher: names[duel["finisher"]],
        titles: cards.to_h { |card| [ card.name, card.title ] } }
    end

    def short? = AntiFarm.short?(@match)

    def character(player)
      character = Characters::Roster.find(@match.bot&.character)
      { name: character.name, bonus: character.victory_bonus, era: character.era, deck_era: deck_era(player, character) } if character
    end

    def deck_era(player, character)
      return character.era if character.era == Card::ERAS.first

      Decks::Era.of(Card.eras(player.codes).values)
    end

    def today = Time.current.in_time_zone(ZONE).all_day

    def earned_today(user) = user.dp_transactions.where(reason: "duel", created_at: today).sum(:amount)

    def level_up(user)
      user.with_lock do
        gained = Level.gained(user)
        next [] unless gained.positive?

        level = user.level + gained
        dp = LEVEL_UP_DP * gained
        user.update!(level:, level_started_dp: user.level_started_dp + (gained * Level::DP_PER_LEVEL))
        Ledger.post!(user, dp, reason: "level_up", key: "nivel:#{level}", ref: @match)
        [ { key: "level_up", label: "Subiu para o nível #{level}", dp: } ]
      end
    end
  end
end
