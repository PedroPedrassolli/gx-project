class AddChainModeToMatchPlayers < ActiveRecord::Migration[8.1]
  def up
    add_column :match_players, :chain_mode, :string, default: "auto", null: false
    execute "UPDATE match_players SET chain_mode = 'always' WHERE always_chain"
  end

  def down
    remove_column :match_players, :chain_mode
  end
end
