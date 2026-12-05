class MissionCompletion < ApplicationRecord
  belongs_to :user
  belongs_to :card, optional: true
  belongs_to :match, optional: true
end
