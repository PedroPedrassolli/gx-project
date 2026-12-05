class RemoveAlwaysChainFromMatchPlayers < ActiveRecord::Migration[8.1]
  def change
    remove_column :match_players, :always_chain, :boolean, default: false, null: false
  end
end
