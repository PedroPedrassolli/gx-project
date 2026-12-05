class AddSeenAtToCollectionCards < ActiveRecord::Migration[8.1]
  def up
    add_column :collection_cards, :seen_at, :datetime
    execute "UPDATE collection_cards SET seen_at = obtained_at"
  end

  def down
    remove_column :collection_cards, :seen_at
  end
end
