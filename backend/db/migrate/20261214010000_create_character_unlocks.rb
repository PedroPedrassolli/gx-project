class CreateCharacterUnlocks < ActiveRecord::Migration[8.1]
  def change
    create_table :character_unlocks do |t|
      t.references :user, null: false, foreign_key: true, index: false
      t.string :character, null: false
      t.datetime :created_at, null: false
    end
    add_index :character_unlocks, %i[user_id character], unique: true
  end
end
