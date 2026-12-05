class DpTransaction < ApplicationRecord
  belongs_to :user
  belongs_to :ref, polymorphic: true, optional: true

  def readonly? = persisted?
end
