class AddConfirmedAtToSessions < ActiveRecord::Migration[8.1]
  def change
    add_column :sessions, :confirmed_at, :datetime
  end
end
