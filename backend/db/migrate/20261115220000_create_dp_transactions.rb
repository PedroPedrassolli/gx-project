class CreateDpTransactions < ActiveRecord::Migration[8.1]
  def change
    create_table :dp_transactions do |t|
      t.references :user, null: false, foreign_key: true, index: false
      t.string :reason, null: false
      t.integer :amount, null: false
      t.integer :balance_after, null: false
      t.references :ref, polymorphic: true
      t.string :key, null: false
      t.text :note
      t.datetime :created_at, null: false
    end
    add_index :dp_transactions, %i[user_id key], unique: true
    add_index :dp_transactions, %i[user_id id]

    add_column :users, :level, :integer, null: false, default: 1
    add_column :users, :dp_earned, :integer, null: false, default: 0
    add_column :match_players, :rewards, :jsonb
    add_column :matches, :win_reason, :integer
  end
end
