module Economy
  class ChallengeProgress
    LISTS = (Challenges::LIST + EraChallenges::LIST).freeze

    def initialize(match)
      @match = match
    end

    def complete(player, user, stats)
      had = user.user_challenges.pluck(:number)
      new_numbers = Challenges.completed(facts(player, stats), LISTS) - had
      new_numbers.each { |number| user.user_challenges.create!(number:, match: @match) }
      { new: new_numbers, total: had.size + new_numbers.size }
    end

    private

    def facts(player, stats)
      main, extra = deck_cards(player)
      by_engine = stats[:engine_win]
      Challenges::Facts.new(won: by_engine && stats[:result] == :win, draw: by_engine && stats[:result] == :draw, counts: stats[:duel],
                            main:, extra:, restricted:, era_win: era_win(main + extra), **stats.slice(:turns, :opponent_turn, :win_reason, :summoned, :used, :finisher))
    end

    def era_win(cards) = EraWin.new(eras: cards.map(&:era).tally, rival: @match.bot&.character, turns: @match.turn)

    def deck_cards(player)
      lists = player.deck.values_at("main", "extra")
      cards = Card.where(engine_code: lists.flatten.uniq).index_by(&:engine_code)
      lists.map { |codes| cards.values_at(*codes).compact }
    end

    def restricted
      @restricted ||= BanlistEntry.joins(:banlist).where(banlists: { name: Catalog::Importer::DEFAULT_BANLIST }).pluck(:card_id).to_set
    end
  end
end
