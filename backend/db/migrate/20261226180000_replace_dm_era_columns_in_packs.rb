class ReplaceDmEraColumnsInPacks < ActiveRecord::Migration[8.1]
  def change
    change_table :packs do |t|
      t.integer :cover_code
      t.jsonb :sources, null: false, default: []
    end
    reversible do |dir|
      dir.up do
        execute "UPDATE packs SET cover_code = dm_cover, sources = dm_sources"
        execute "DELETE FROM pack_cards WHERE dm_era = false"
      end
    end
  end
end
