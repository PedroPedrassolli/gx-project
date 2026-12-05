class Card < ApplicationRecord
  has_many :pack_cards, dependent: :destroy
  has_many :packs, through: :pack_cards
  has_many :banlist_entries, dependent: :destroy
  has_many :converter_group_cards, dependent: :destroy
end
