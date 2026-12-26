class PlayerRecord < ApplicationRecord
  COUNTERS = %w[player_wins player_losses player_draws character_wins character_losses character_draws surrenders streak best_streak mission_wins mission_streak].freeze

  belongs_to :user

  def self.count!(match)
    return if match.finish_reason == "admin"

    against = match.bot ? "character" : "player"
    accounts = User.where(id: match.players.filter_map(&:user_id)).ids.to_set
    match.players.each do |player|
      next unless accounts.include?(player.user_id)

      record = create_or_find_by!(user_id: player.user_id)
      record.with_lock do
        record.add(against:, **outcome(match.winner_team, match.finish_reason, player.team))
        record.save!
      end
    end
  end

  def self.count_mission!(user, result:, counts:)
    record = create_or_find_by!(user_id: user.id)
    record.with_lock do
      record.count_mission(result:, counts:)
      record.save!
    end
  end

  def self.outcome(winner_team, finish_reason, team)
    result = if winner_team.nil? then "draws" elsif winner_team == team then "wins" else "losses" end
    { result:, surrendered: result == "losses" && finish_reason == "surrender" }
  end

  def add(against:, result:, surrendered:)
    increment("#{against}_#{result}")
    increment(:surrenders) if surrendered
    self.streak = result == "wins" ? streak + 1 : 0
    self.best_streak = [ best_streak, streak ].max
  end

  def count_mission(result:, counts:)
    increment(:mission_wins) if counts
    self.mission_streak = if counts then mission_streak + 1 elsif result == :win then mission_streak else 0 end
  end

  def summary
    { player: side("player"), character: side("character"), surrenders:, streak:, best_streak: }
  end

  private

  def side(against) = %w[wins losses draws].index_with { |result| self["#{against}_#{result}"] }
end
