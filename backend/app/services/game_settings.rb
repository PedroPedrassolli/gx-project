module GameSettings
  class Invalid < StandardError; end
  class Conflict < StandardError; end

  SWITCH_ON = { "enabled" => true, "message" => "" }.freeze
  SWITCHES = %w[shop characters rooms sign_up].freeze
  DEFAULTS = {
    "rarity_weights" => { "common" => 75, "rare" => 18, "super_rare" => 5, "ultra_rare" => 2 }.freeze,
    "anti_farm" => { "short_turns" => 3, "short_minutes" => 1, "short_dp" => 10, "daily_cap" => 50_000 }.freeze,
    **SWITCHES.index_with(SWITCH_ON),
    "new_eras" => { "access" => "off", "bonus_percent" => 50 }.freeze,
    "dm_era" => { "access" => "off" }.freeze
  }.freeze
  LIMITS = { "short_turns" => 0..20, "short_minutes" => 0..30, "short_dp" => 0..1000, "daily_cap" => 100..1_000_000 }.freeze
  BONUS_PERCENT = 0..200
  LABELS = { "common" => "Comum", "rare" => "Rara", "super_rare" => "Super rara", "ultra_rare" => "Ultra rara",
             "short_turns" => "Turnos do duelo curto", "short_minutes" => "Minutos do duelo curto",
             "short_dp" => "DP do duelo curto", "daily_cap" => "Teto diário", "bonus_percent" => "Prêmio por época" }.freeze
  MAINTENANCE = "Em manutenção. Volte daqui a pouco.".freeze
  ON_OFF = { true => true, false => false, "true" => true, "false" => false }.freeze

  module_function

  def all = Current.game_settings ||= DEFAULTS.merge(GameSetting.where(key: DEFAULTS.keys).pluck(:key, :value).to_h)

  def rarity_weights = all.fetch("rarity_weights")

  def anti_farm = all.fetch("anti_farm")

  def off_message(switch)
    setting = all.fetch(switch)
    setting["message"].presence || MAINTENANCE unless setting["enabled"]
  end

  def maintenance = SWITCHES.filter_map { |switch| [ switch, off_message(switch) ] if off_message(switch) }.to_h

  def listing
    rows = GameSetting.includes(:updated_by).index_by(&:key)
    DEFAULTS.map do |key, default|
      row = rows[key]
      { key:, value: default.merge(row&.value || {}), default:, version: row&.version || 0,
        changed_by: row&.updated_by&.nickname, changed_at: row&.updated_at }
    end
  end

  def update!(key, value, admin:, reason:, version:)
    value = normalize(key, value || {})
    write(key, admin:, reason:, version:) do |row, before|
      row.update!(value:, updated_by: admin, version: row.new_record? ? 1 : row.version + 1)
      [ before, value ]
    end
  end

  def reset!(key, admin:, reason:, version:)
    write(key, admin:, reason:, version:) do |row, before|
      raise Invalid, "Já está no padrão." if row.new_record?

      row.destroy!
      [ before, DEFAULTS.fetch(key) ]
    end
  end

  def write(key, admin:, reason:, version:)
    raise Invalid, "Valor desconhecido." unless DEFAULTS.key?(key)
    text = reason.is_a?(String) ? reason.strip : ""
    error = AdminAction.reason_error(text)
    raise Invalid, error if error

    dm_era = DmEra.open?
    GameSetting.transaction do
      row = GameSetting.lock.find_or_initialize_by(key:)
      raise Conflict, "Outro admin mudou este valor. Confira o valor de agora." unless (row.persisted? ? row.version : 0) == version.to_i

      before, after = yield(row, row.value || DEFAULTS.fetch(key))
      AdminAction.create!(admin:, kind: "setting", reason: text, before: { key => before }, after: { key => after })
      Current.game_settings = nil
      Catalog::BanlistImport.new.call unless DmEra.open? == dm_era
      DmEra.keep_unlocks if %w[new_eras dm_era].include?(key)
    end
  rescue ActiveRecord::RecordNotUnique
    raise Conflict, "Outro admin mudou este valor. Confira o valor de agora."
  end

  def normalize(key, value)
    case key
    when "rarity_weights" then weights(value)
    when "anti_farm" then LIMITS.to_h { |name, range| [ name, integer(value, name, range) ] }
    when "new_eras" then new_eras(value)
    when "dm_era" then { "access" => access(value, "a era DM") }
    else switch(value)
    end
  end

  def weights(value)
    numbers = DEFAULTS.fetch("rarity_weights").keys.to_h { |rarity| [ rarity, integer(value, rarity, 0..100) ] }
    raise Invalid, "Os pesos precisam somar 100." unless numbers.values.sum == 100
    raise Invalid, "Alguma raridade além da comum precisa ter peso." if numbers.except("common").values.sum.zero?

    numbers
  end

  def new_eras(value)
    { "access" => access(value, "as novas eras"),
      "bonus_percent" => integer(DEFAULTS.fetch("new_eras").merge(value), "bonus_percent", BONUS_PERCENT) }
  end

  def access(value, what)
    raise Invalid, "Escolha quem vê #{what}." unless NewEras::ACCESS.include?(value["access"])

    value["access"]
  end

  def switch(value)
    enabled = ON_OFF.fetch(value["enabled"]) { raise Invalid, "Diga se fica ligado ou desligado." }

    message = value["message"].to_s.strip
    raise Invalid, "A mensagem tem no máximo 200 caracteres." if message.length > 200

    { "enabled" => enabled, "message" => message }
  end

  def integer(value, name, range)
    number = Integer(value[name].to_s, exception: false)
    raise Invalid, "#{LABELS.fetch(name)}: use um número inteiro de #{range.min} a #{range.max}." unless number && range.cover?(number)

    number
  end
end
