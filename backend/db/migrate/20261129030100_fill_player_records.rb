class FillPlayerRecords < ActiveRecord::Migration[8.1]
  def up
    PlayerRecord.reset_column_information
    PlayerRecord.rebuild!
  end

  def down
    PlayerRecord.delete_all
  end
end
