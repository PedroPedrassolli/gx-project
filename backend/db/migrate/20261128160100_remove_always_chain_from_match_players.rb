# O "sempre perguntar" virou o chain_mode "always" no GXP-145, que já deixou a coluna ignorada
# no deploy anterior; agora ela sai.
class RemoveAlwaysChainFromMatchPlayers < ActiveRecord::Migration[8.1]
  def change
    remove_column :match_players, :always_chain, :boolean, default: false, null: false
  end
end
