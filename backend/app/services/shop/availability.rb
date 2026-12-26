module Shop
  class Availability
    DAYS = %w[domingo segunda terca quarta quinta sexta sabado].freeze
    ON_DAY = { "domingo" => "num domingo", "segunda" => "numa segunda", "terca" => "numa terça", "quarta" => "numa quarta",
               "quinta" => "numa quinta", "sexta" => "numa sexta", "sabado" => "num sábado" }.freeze

    ALL_CARDS = "de todas as cartas do jogo".freeze
    OLD_CARDS = "de todas as cartas de DM e GX".freeze

    def self.for(user)
      progress = Collections::Progress.new(user)
      names = Pack.pluck(:id, :name).to_h
      by_name = ->(packs) { packs.to_h { |pack| [ names.fetch(pack[:id]), pack ] } }
      dm = DmEra.open_to?(user)
      new(level: user.level, day: DAYS[Time.current.wday], total: progress.first_pool, packs: by_name.call(progress.packs),
          before_dm: dm ? by_name.call(progress.packs_before_dm) : {}, rules: dm ? Pack.pluck(:name, :availability).to_h : {},
          pool: NewEras.open_to?(user) ? OLD_CARDS : ALL_CARDS,
          characters: user.character_wins.pluck(:character), challenges: user.user_challenges.where(number: Economy::Challenges::POSSIBLE).count,
          missions: user.mission_completions.where(period: Economy::Missions::ONCE).pluck(:mission), codes: user.code_unlocks.pluck(:code))
    end

    def initialize(level:, day:, total:, packs:, before_dm: {}, rules: {}, pool: ALL_CARDS, challenges: 0, characters: [], missions: [], codes: [])
      @level = level
      @day = day
      @total = total
      @packs = packs
      @before_dm = before_dm
      @rules = rules
      @pool = pool
      @characters = characters
      @challenges = challenges
      @missions = missions
      @codes = codes
    end

    def of(pack)
      state = call(pack.availability)
      return state if state[:available]

      @rules.values_at(*pack.dm_sources).compact.map { |rule| call(rule) }.find { |other| other[:available] } || state
    end

    def call(rule)
      parts = rules(rule).map { |each| check(each) }
      return { available: true, hint: nil, progress: nil } if parts.any? { |part| part[:available] }

      { available: false, hint: hint(parts), progress: parts.filter_map { |part| part[:progress] }.max }
    end

    private

    def rules(rule) = rule["regra"] == "qualquer" ? rule["regras"] : [ rule ]

    def check(rule)
      case rule["regra"]
      when "sempre" then { available: true }
      when "dia" then by_day(rule["dia"], rule["nivel_libera"])
      when "nivel" then by_level(rule["nivel"])
      when "porcentagem_de_pacote" then percent_of_pack(rule["pacote"], rule["porcentagem"])
      when "porcentagem_do_total" then percent(@total, rule["porcentagem"], @pool)
      when "todos_os_desafios" then all_challenges
      when "vitoria" then { available: @characters.include?(rule["personagem"]), hint: "vença #{Characters::Roster.name_of(rule['personagem'])}" }
      when "missao" then { available: @missions.include?(rule["missao"]), hint: "conclua a missão #{Economy::Missions.name_of(rule['missao'])}" }
      else { available: @codes.include?(Code.unlock_key(rule["codigo"])), hint: "digite o código secreto na loja" }
      end
    end

    def by_day(day, level)
      { available: day == @day || @level >= level, hint: "volte #{ON_DAY.fetch(day)} ou chegue ao nível #{level}", progress: share(@level, level) }
    end

    def by_level(level) = { available: @level >= level, hint: "chegue ao nível #{level}", progress: share(@level, level) }

    def all_challenges
      all = Economy::Challenges::POSSIBLE.size
      { available: @challenges >= all, hint: "conclua todos os desafios (você tem #{@challenges} de #{all})", progress: share(@challenges, all) }
    end

    def percent_of_pack(name, needed)
      what = "das cartas de #{Pack.title(name)}"
      now = percent(@packs.fetch(name), needed, what)
      before = @before_dm[name] && percent(@before_dm[name], needed, what)
      before&.dig(:available) ? before : now
    end

    def percent(progress, needed, what)
      have = progress[:owned] * 100 / [ progress[:cards], 1 ].max
      { available: progress[:owned] * 100 >= progress[:cards] * needed,
        hint: "tenha #{needed}% #{what} (você tem #{have}%)", progress: share(have, needed) }
    end

    def share(have, needed) = [ have * 100 / needed, 99 ].min

    def hint(parts)
      "#{parts.pluck(:hint).join(', ou ')}.".upcase_first
    end
  end
end
