class CreatePlayerRecords < ActiveRecord::Migration[8.1]
  def change
    create_table :player_records do |t|
      t.references :user, null: false, foreign_key: true, index: { unique: true }
      t.integer :player_wins, :player_losses, :player_draws, :character_wins, :character_losses, :character_draws,
                :surrenders, :streak, :best_streak, default: 0, null: false
      t.timestamps
    end
    add_column :users, :avatar, :string
  end
end
