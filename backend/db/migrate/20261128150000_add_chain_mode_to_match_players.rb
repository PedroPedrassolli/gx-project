# O modo da corrente de cada jogador (GXP-145): "auto" (só pergunta quando alguma carta tem
# motivo para responder), "always" (toda janela) ou "never" (só a obrigatória). Quem tinha o
# "sempre perguntar" (always_chain) fica com "always". A coluna velha sai num PR seguinte,
# depois deste deploy (o modelo já a ignora).
class AddChainModeToMatchPlayers < ActiveRecord::Migration[8.1]
  def up
    add_column :match_players, :chain_mode, :string, default: "auto", null: false
    execute "UPDATE match_players SET chain_mode = 'always' WHERE always_chain"
  end

  def down
    remove_column :match_players, :chain_mode
  end
end
