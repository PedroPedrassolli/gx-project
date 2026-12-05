class RoomPlayer < ApplicationRecord
  belongs_to :room, touch: true
  belongs_to :user
  belongs_to :deck, optional: true
end
