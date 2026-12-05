class AddTextPtUnofficialToCards < ActiveRecord::Migration[8.1]
  def change
    add_column :cards, :text_pt_unofficial, :boolean, null: false, default: false
  end
end
