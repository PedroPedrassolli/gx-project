class AddNameIndexToCards < ActiveRecord::Migration[8.1]
  def change
    add_index :cards, :name
  end
end
