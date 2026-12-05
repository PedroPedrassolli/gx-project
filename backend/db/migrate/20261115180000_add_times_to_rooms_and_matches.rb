class AddTimesToRoomsAndMatches < ActiveRecord::Migration[8.1]
  def change
    add_column :rooms, :decision_seconds, :integer, default: 90
    add_column :rooms, :duel_minutes, :integer, default: 60
    add_column :matches, :decision_seconds, :integer, default: 90
    add_column :matches, :duel_minutes, :integer, default: 60
  end
end
