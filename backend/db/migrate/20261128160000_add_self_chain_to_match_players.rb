# Perguntar para encadear nos próprios efeitos (GXP-146). Falso por padrão, como o Self Chain
# do Master Duel no modo Automático: o servidor passa a janela em que o último elo da corrente
# é do próprio jogador.
class AddSelfChainToMatchPlayers < ActiveRecord::Migration[8.1]
  def change
    add_column :match_players, :self_chain, :boolean, default: false, null: false
  end
end
