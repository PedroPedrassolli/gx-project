class Pack < ApplicationRecord
  has_many :pack_cards, dependent: :destroy
  has_many :cards, through: :pack_cards
end
