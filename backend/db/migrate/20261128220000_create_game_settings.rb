class CreateGameSettings < ActiveRecord::Migration[8.1]
  def change
    create_table :game_settings do |t|
      t.string :key, null: false, index: { unique: true }
      t.jsonb :value, null: false
      t.integer :version, default: 1, null: false
      t.references :updated_by, foreign_key: { to_table: :users, on_delete: :nullify }
      t.timestamps
    end
  end
end
