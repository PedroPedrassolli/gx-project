class CreateBugReports < ActiveRecord::Migration[8.1]
  def change
    create_table :bug_reports do |t|
      t.references :user, foreign_key: true, index: false
      t.references :card, foreign_key: true
      t.references :match, foreign_key: { on_delete: :nullify }
      t.string :reason, null: false
      t.text :note, default: "", null: false
      t.jsonb :context, default: {}, null: false
      t.string :user_agent, default: "", null: false
      t.string :request_id, default: "", null: false
      t.string :state, default: "new", null: false
      t.text :admin_note, default: "", null: false
      t.datetime :closed_at
      t.timestamps
      t.index %i[user_id created_at]
      t.index %i[state closed_at]
    end
    add_reference :admin_actions, :bug_report, foreign_key: { on_delete: :nullify }
  end
end
