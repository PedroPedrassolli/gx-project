class PackCard < ApplicationRecord
  include DmShelf

  belongs_to :pack
  belongs_to :card

  enum :rarity, { common: "common", rare: "rare", super_rare: "super_rare", ultra_rare: "ultra_rare" }, validate: true

  scope :shown_to, ->(user) { on_shelf(DmEra.open_to?(user)) }
end
