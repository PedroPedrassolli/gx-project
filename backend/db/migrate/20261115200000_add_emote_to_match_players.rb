class AddEmoteToMatchPlayers < ActiveRecord::Migration[8.1]
  def change
    add_column :match_players, :emote, :string
    add_column :match_players, :emote_at, :datetime
  end
end
