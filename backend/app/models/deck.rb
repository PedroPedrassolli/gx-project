class Deck < ApplicationRecord
  LIMIT_PER_USER = 50

  belongs_to :user
  has_many :deck_cards, dependent: :delete_all

  normalizes :name, with: ->(name) { PlainText.line(name) }

  validates :name, presence: true, length: { maximum: 40 }
end
