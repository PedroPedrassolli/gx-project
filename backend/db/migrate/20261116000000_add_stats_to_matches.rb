class AddStatsToMatches < ActiveRecord::Migration[8.1]
  def change
    add_column :matches, :stats, :jsonb
  end
end
