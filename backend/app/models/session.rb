class Session < ApplicationRecord
  DURATION = 90.days

  belongs_to :user

  scope :active, -> { where(created_at: DURATION.ago..) }
  scope :expired, -> { where(created_at: ...DURATION.ago) }

  CONFIRMED_FOR = 15.minutes

  def recently_confirmed? = [ confirmed_at, created_at ].compact.max > CONFIRMED_FOR.ago
end
