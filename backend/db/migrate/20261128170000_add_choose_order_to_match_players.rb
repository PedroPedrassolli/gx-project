# A ordem dos efeitos que ativam juntos (GXP-148): falso por padrão, como o Master Duel, em que
# o sistema decide a ordem; quem liga escolhe a ordem na tela, como antes.
class AddChooseOrderToMatchPlayers < ActiveRecord::Migration[8.1]
  def change
    add_column :match_players, :choose_order, :boolean, default: false, null: false
  end
end
