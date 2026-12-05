class AddHandsToRooms < ActiveRecord::Migration[8.1]
  def change
    add_column :rooms, :hands, :jsonb, null: false, default: {}
    add_column :rooms, :last_hands, :jsonb
    add_column :rooms, :chooser_seat, :integer
  end
end
