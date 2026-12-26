class PackCard < ApplicationRecord
  self.ignored_columns += %w[dm_era]

  belongs_to :pack
  belongs_to :card

  enum :rarity, { common: "common", rare: "rare", super_rare: "super_rare", ultra_rare: "ultra_rare" }, validate: true
end
