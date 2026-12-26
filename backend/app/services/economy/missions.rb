module Economy
  class Missions
    FILE = Rails.root.join("db/seeds/missoes.yml")
    ONCE = "once"
    RARITIES = { "super_rara" => "Super rara", "ultra_rara" => "Ultra rara" }.freeze
    GOALS = { "vitorias" => "Vencer %d duelos", "vitorias_no_mesmo_domingo" => "Vencer %d duelos no mesmo domingo",
              "vitorias_na_semana" => "Vencer %d duelos na mesma semana", "vitorias_seguidas" => "Vencer %d duelos seguidos" }.freeze

    def self.all = @all ||= YAML.safe_load_file(FILE)
    def self.shown_to(user) = NewEras.open_to?(user) ? all : all.reject { |mission| mission["epoca"] }
    def self.name_of(id) = all.find { |mission| mission["id"] == id }&.fetch("nome")

    def initialize(user)
      @user = user
    end

    def progress
      missions.map do |mission|
        goal, target = mission["objetivo"].first
        finished = done.include?([ mission["id"], period(mission, nil) ])
        { id: mission["id"], name: mission["nome"], goal: mission["descricao"] || format(GOALS.fetch(goal), target), reward: reward_text(mission),
          progress: finished ? target : progress_of(mission, goal, target), target:, done: finished, repeats: mission.key?("repete"),
          eras: (true if mission["epoca"]) }.compact
      end
    end

    def award(match)
      count_rules(match)
      missions.filter_map do |mission|
        goal, target = mission["objetivo"].first
        value = count(mission, goal)
        reached = goal == "vitorias_seguidas" ? value.positive? && (value % target).zero? : value >= target
        complete(mission, period(mission, match), match) if reached
      end
    end

    private

    def missions = @missions ||= self.class.shown_to(@user)

    def count_rules(match)
      ruled = missions.select { |mission| mission["regra"] }
      return if ruled.empty?

      win = EraWin.of(match.players.find { |player| player.user_id == @user.id }, @user)
      reached = ruled.select { |mission| win.fits?(mission["regra"]) }.pluck("id")
      record.update!(mission_counts: record.mission_counts.merge(reached.index_with { |id| rule_count(id) + 1 }))
    end

    def rule_count(id) = record&.mission_counts.to_h.fetch(id, 0)

    def done = @done ||= @user.mission_completions.pluck(:mission, :period)

    def progress_of(mission, goal, target)
      value = count(mission, goal)
      goal == "vitorias_seguidas" ? value % target : [ value, target ].min
    end

    def period(mission, match)
      case mission["repete"]
      when "semanal" then Date.current.strftime("%G-W%V")
      when "sempre" then "match-#{match&.id}"
      else ONCE
      end
    end

    def complete(mission, period, match)
      return if done.include?([ mission["id"], period ])

      card = prize(mission)
      @user.mission_completions.create!(mission: mission["id"], period:, card:, match:)
      CollectionCard.add!(@user, { card.id => 1 }) if card
      { name: mission["nome"], card: card&.title, packs: packs(mission) }
    end

    def prize(mission)
      return new_card(mission["premio"]) if mission.dig("premio", "raridade")

      turn = mission.dig("premio", "carta_da_vez")
      name = turn ? turn[done.count { |id, _period| id == mission["id"] } % turn.size] : mission.dig("premio", "carta_sorteada_entre")&.sample(random: SecureRandom)
      Card.find_by!(name:) if name
    end

    def new_card(prize)
      cards = Card.where({ upcoming: true, era: prize["era"] }.compact).joins(:pack_cards).merge(PackCard.shown_to(@user))
                  .where(pack_cards: { rarity: Catalog::Importer::RARITIES.fetch(prize["raridade"]) }).order(:id)
      missing = cards.where.not(id: @user.collection_cards.select(:card_id))
      Card.find((missing.ids.presence || cards.ids).sample(random: SecureRandom))
    end

    def reward_text(mission)
      prize = mission["premio"].to_h
      return "Dá uma #{RARITIES.fetch(prize['raridade'])} #{prize['era'] ? "do #{Card::ERA_NAMES.fetch(prize['era'])}" : 'das épocas novas'}" if prize["raridade"]
      return "Libera #{sentence(packs(mission))} na loja" if mission["libera_pacotes"]
      return "Dá a carta da vez, uma por semana" if mission.dig("premio", "carta_da_vez")

      "Dá uma carta sorteada entre #{sentence(Card.where(name: mission.dig('premio', 'carta_sorteada_entre')).order(:id).map(&:title))}"
    end

    def packs(mission) = Pack.opened_with(mission["libera_pacotes"].to_a, @user)

    def sentence(names) = names.to_sentence(two_words_connector: " e ", last_word_connector: " e ")

    def count(mission, goal)
      today = Date.current
      case goal
      when "vitorias_na_regra" then rule_count(mission["id"])
      when "vitorias" then record&.mission_wins.to_i
      when "vitorias_no_mesmo_domingo" then today.sunday? ? recent_wins.count { |time| time.to_date == today } : 0
      when "vitorias_na_semana" then recent_wins.count { |time| time >= Time.current.beginning_of_week }
      else record&.mission_streak.to_i
      end
    end

    def record = @record ||= PlayerRecord.find_by(user_id: @user.id)

    def recent_wins
      @recent_wins ||= MatchPlayer.where(user_id: @user.id, mission_win: true).joins(:match).pluck("matches.finished_at").map(&:in_time_zone)
    end
  end
end
