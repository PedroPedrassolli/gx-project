class DropEraSwitchColumns < ActiveRecord::Migration[8.1]
  def change
    remove_column :cards, :upcoming, :boolean, null: false, default: false
    remove_column :packs, :upcoming, :boolean, null: false, default: false
    remove_column :packs, :dm_era, :boolean
    remove_column :packs, :dm_cover, :integer
    remove_column :packs, :dm_sources, :jsonb, null: false, default: []
    remove_column :pack_cards, :dm_era, :boolean
    reversible do |dir|
      dir.up { execute "DELETE FROM game_settings WHERE key IN ('dm_era', 'new_eras')" }
    end
  end
end
