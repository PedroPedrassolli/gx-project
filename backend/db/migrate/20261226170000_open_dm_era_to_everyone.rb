class OpenDmEraToEveryone < ActiveRecord::Migration[8.1]
  def up
    execute <<~SQL
      INSERT INTO character_unlocks (user_id, character, created_at)
      SELECT user_id, 'dark_magician_girl', now()
      FROM character_wins
      WHERE character = 'jaden' AND wins > 0
      ON CONFLICT (user_id, character) DO NOTHING
    SQL
    show_to("everyone")
  end

  def down
    show_to("admins")
  end

  private

  def show_to(access)
    execute <<~SQL
      UPDATE game_settings
      SET value = '{"access": "#{access}"}', version = version + 1, updated_at = now()
      WHERE key = 'dm_era'
    SQL
  end
end
