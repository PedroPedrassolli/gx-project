class PackOpening < ApplicationRecord
  belongs_to :user
  belongs_to :pack

  def readonly? = persisted?
end
