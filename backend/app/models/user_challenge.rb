class UserChallenge < ApplicationRecord
  belongs_to :user
  belongs_to :match, optional: true
end
