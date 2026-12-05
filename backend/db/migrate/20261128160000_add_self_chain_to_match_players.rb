class AddSelfChainToMatchPlayers < ActiveRecord::Migration[8.1]
  def change
    add_column :match_players, :self_chain, :boolean, default: false, null: false
  end
end
