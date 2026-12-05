class AddEventsToMatches < ActiveRecord::Migration[8.1]
  def change
    change_table :matches, bulk: true do |t|
      t.jsonb :events, null: false, default: []
      t.integer :events_count, null: false, default: 0
      t.jsonb :chain, null: false, default: []
    end
  end
end
