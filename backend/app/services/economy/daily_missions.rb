module Economy
  class DailyMissions
    FILE = Rails.root.join("db/seeds/missoes_diarias.yml")
    DIFFICULTIES = { "facil" => "Fácil", "media" => "Média", "dificil" => "Difícil" }.freeze
    PER_DIFFICULTY = 2

    def self.all = @all ||= YAML.safe_load_file(FILE)

    def self.of_day(day)
      random = Random.new(day.jd)
      DIFFICULTIES.keys.flat_map { |difficulty| all.select { |mission| mission["dificuldade"] == difficulty }.sample(PER_DIFFICULTY, random:) }
    end

    def initialize(user, day = Date.current)
      @user = user
      @day = day
    end

    def progress
      missions.map do |mission|
        goal, target = mission["objetivo"].first
        finished = done.include?(key(mission))
        { id: mission["id"], name: name(mission), difficulty: mission["dificuldade"], difficulty_label: DIFFICULTIES.fetch(mission["dificuldade"]),
          dp: mission["dp"], progress: finished ? target : [ count(goal), target ].min, target:, done: finished }
      end
    end

    def award(match)
      missions.filter_map do |mission|
        goal, target = mission["objetivo"].first
        next if done.include?(key(mission)) || count(goal) < target

        Ledger.post!(@user, mission["dp"], reason: "daily_mission", key: key(mission), ref: match)
        { key: "daily_mission", label: "Missão de hoje: #{name(mission)}", dp: mission["dp"] }
      end
    end

    private

    def missions = @missions ||= self.class.of_day(@day)

    def name(mission) = format(mission["nome"], mission["objetivo"].values.sole.to_fs(:delimited, delimiter: "."))

    def key(mission) = "missao_do_dia:#{@day.iso8601}:#{mission['id']}"

    def done = @done ||= @user.dp_transactions.where(key: missions.map { |mission| key(mission) }).pluck(:key)

    def count(goal)
      case goal
      when "duelos" then duels.size
      when "vitorias" then duels.count { |duel| duel[:win] }
      when "vitorias_contra_personagens" then duels.count { |duel| duel[:win] && duel[:character] }
      when "vitorias_contra_epoca_mais_nova" then duels.count { |duel| duel[:win] && EraWin.of(duel[:player], eras:).newer_rival? }
      else duels.sum { |duel| duel[:counters][goal].to_i }
      end
    end

    def eras = @eras ||= Card.eras(duels.flat_map { |duel| duel[:player].codes })

    def duels
      @duels ||= MatchPlayer.where(user_id: @user.id).joins(:match).includes(match: :players)
                            .where(matches: { status: "finished", finished_at: @day.all_day })
                            .reject { |player| AntiFarm.short?(player.match) }
                            .map { |player| duel(player) }
    end

    def duel(player)
      match = player.match
      { player:, win: match.winner_team == player.team, character: match.bot.present?, counters: match.stats.to_h.dig("teams", player.team).to_h }
    end
  end
end
