class AddSeenPackIdsToUsers < ActiveRecord::Migration[8.1]
  def change
    add_column :users, :seen_pack_ids, :bigint, array: true, null: false, default: []
  end
end
