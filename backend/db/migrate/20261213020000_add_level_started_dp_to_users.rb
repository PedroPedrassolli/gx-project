class AddLevelStartedDpToUsers < ActiveRecord::Migration[8.1]
  def change
    add_column :users, :level_started_dp, :integer, default: 0, null: false
  end
end
