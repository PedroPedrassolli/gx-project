class AddMissionCountersToPlayerRecords < ActiveRecord::Migration[8.1]
  def up
    add_column :player_records, :mission_wins, :integer, null: false, default: 0
    add_column :player_records, :mission_streak, :integer, null: false, default: 0
    add_check_constraint :player_records, "mission_wins >= 0", name: "player_records_mission_wins_check"
    add_check_constraint :player_records, "mission_streak >= 0", name: "player_records_mission_streak_check"
  end

  def down
    remove_column :player_records, :mission_streak
    remove_column :player_records, :mission_wins
  end
end
