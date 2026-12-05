class CollectionCard < ApplicationRecord
  belongs_to :user
  belongs_to :card

  validates :quantity, numericality: { only_integer: true, greater_than: 0 }

  def self.add!(user, quantities)
    now = Time.current
    rows = quantities.map { |card_id, quantity| { user_id: user.id, card_id:, quantity:, obtained_at: now } }
    upsert_all(rows, unique_by: %i[user_id card_id], record_timestamps: true,
                     on_duplicate: Arel.sql("quantity = collection_cards.quantity + EXCLUDED.quantity, updated_at = EXCLUDED.updated_at"))
  end
end
