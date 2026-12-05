class AddAlwaysChainToMatchPlayers < ActiveRecord::Migration[8.1]
  def change
    add_column :match_players, :always_chain, :boolean, null: false, default: false
  end
end
