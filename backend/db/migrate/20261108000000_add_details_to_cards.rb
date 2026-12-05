class AddDetailsToCards < ActiveRecord::Migration[8.1]
  def change
    change_table :cards, bulk: true do |t|
      t.string :name_pt
      t.string :card_type
      t.string :property
      t.string :card_attribute
      t.string :race
      t.string :monster_types, array: true, null: false, default: []
      t.integer :level
      t.integer :attack
      t.integer :defense
      t.text :text
      t.text :text_pt
    end
  end
end
