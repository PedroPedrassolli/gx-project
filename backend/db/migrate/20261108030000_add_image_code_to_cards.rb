class AddImageCodeToCards < ActiveRecord::Migration[8.1]
  def change
    add_column :cards, :image_code, :integer
  end
end
