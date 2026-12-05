module Economy
  module AntiFarm
    module_function

    def apply(subtotal, short:, earned_today:)
      rules = GameSettings.anti_farm
      cuts = []
      total = subtotal
      cut = lambda do |key, label, value|
        cuts << { key:, label:, dp: value - total } if value < total
        total = [ value, total ].min
      end
      cut.call("short", "Duelo curto (menos de #{rules['short_turns']} turnos ou de #{rules['short_minutes']} minutos)", rules["short_dp"]) if short
      cap = rules["daily_cap"]
      cut.call("daily_cap", "Teto de #{cap.to_fs(:delimited, delimiter: '.')} DP por dia em duelos", [ cap - earned_today, 0 ].max)
      { total:, cuts: }
    end
  end
end
