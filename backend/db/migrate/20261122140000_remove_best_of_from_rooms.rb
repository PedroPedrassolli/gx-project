class RemoveBestOfFromRooms < ActiveRecord::Migration[8.1]
  def change
    remove_column :rooms, :best_of, :integer, default: 1, null: false
  end
end
