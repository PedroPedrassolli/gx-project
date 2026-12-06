class CreateWebVitals < ActiveRecord::Migration[8.1]
  def change
    create_table :web_vitals do |t|
      t.string :route, null: false
      t.string :device, null: false
      t.integer :lcp
      t.integer :inp
      t.float :cls
      t.integer :fcp
      t.integer :ttfb
      t.datetime :created_at, null: false
    end
    add_index :web_vitals, :created_at
    add_check_constraint :web_vitals, "device IN ('mobile', 'desktop')", name: "web_vitals_device_check"
    add_check_constraint :web_vitals, "char_length(route) BETWEEN 1 AND 80", name: "web_vitals_route_check"
    %w[lcp inp fcp ttfb].each do |column|
      add_check_constraint :web_vitals, "#{column} BETWEEN 0 AND 60000", name: "web_vitals_#{column}_check"
    end
    add_check_constraint :web_vitals, "cls BETWEEN 0 AND 10", name: "web_vitals_cls_check"
    add_check_constraint :web_vitals, "num_nonnulls(lcp, inp, cls, fcp, ttfb) > 0", name: "web_vitals_metrics_check"
  end
end
