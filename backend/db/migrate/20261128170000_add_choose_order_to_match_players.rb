class AddChooseOrderToMatchPlayers < ActiveRecord::Migration[8.1]
  def change
    add_column :match_players, :choose_order, :boolean, default: false, null: false
  end
end
