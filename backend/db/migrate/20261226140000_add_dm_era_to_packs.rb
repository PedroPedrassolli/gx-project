class AddDmEraToPacks < ActiveRecord::Migration[8.1]
  def change
    change_table :packs, bulk: true do |t|
      t.boolean :dm_era
      t.integer :dm_cover
      t.jsonb :dm_sources, null: false, default: []
    end
    add_column :pack_cards, :dm_era, :boolean
  end
end
