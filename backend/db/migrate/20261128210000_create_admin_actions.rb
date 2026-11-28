class CreateAdminActions < ActiveRecord::Migration[8.1]
  def change
    create_table :admin_actions do |t|
      t.references :admin, foreign_key: { to_table: :users, on_delete: :nullify }
      t.references :user, foreign_key: { on_delete: :nullify }
      t.references :match, foreign_key: { on_delete: :nullify }
      t.string :kind, null: false
      t.text :reason, null: false
      t.jsonb :before, default: {}, null: false
      t.jsonb :after, default: {}, null: false
      t.datetime :created_at, null: false
    end
    add_index :admin_actions, %i[kind created_at]
  end
end
