class AddClockToMatches < ActiveRecord::Migration[8.1]
  def change
    change_table :matches, bulk: true do |t|
      t.datetime :prompt_at
      t.datetime :deadline_at
      t.integer :turn_time_left, null: false, default: 300
      t.string :finish_reason
    end
  end
end
