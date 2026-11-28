class AddFramesToMatches < ActiveRecord::Migration[8.1]
  def change
    add_column :matches, :frames, :jsonb, default: [], null: false
  end
end
