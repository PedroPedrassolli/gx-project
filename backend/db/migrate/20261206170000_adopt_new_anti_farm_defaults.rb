class AdoptNewAntiFarmDefaults < ActiveRecord::Migration[8.1]
  def up
    GameSettings.adopt_new_defaults("anti_farm", { "short_minutes" => 2, "daily_cap" => 15_000 })
  end

  def down; end
end
