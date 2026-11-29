class AdminAction < ApplicationRecord
  KINDS = %w[promote demote ban unban adjust_dp end_match setting bug_report].freeze

  belongs_to :admin, class_name: "User", optional: true
  belongs_to :user, optional: true
  belongs_to :match, optional: true
  belongs_to :bug_report, optional: true

  validates :kind, inclusion: { in: KINDS }
  validates :reason, presence: true, length: { maximum: 500 }

  def readonly? = persisted?
end
