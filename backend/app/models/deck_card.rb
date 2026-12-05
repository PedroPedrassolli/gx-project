class DeckCard < ApplicationRecord
  SECTIONS = %w[main extra].freeze

  belongs_to :deck
  belongs_to :card

  validates :section, inclusion: { in: SECTIONS }
  validates :quantity, numericality: { only_integer: true, in: 1..3 }
end
