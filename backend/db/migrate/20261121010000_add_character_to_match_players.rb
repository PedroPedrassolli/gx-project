class AddCharacterToMatchPlayers < ActiveRecord::Migration[8.1]
  def change
    add_column :match_players, :character, :string
  end
end
