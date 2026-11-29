class AdminAction < ApplicationRecord
  KINDS = %w[promote demote ban unban adjust_dp end_match setting bug_report].freeze

  belongs_to :admin, class_name: "User", optional: true
  belongs_to :user, optional: true
  belongs_to :match, optional: true
  belongs_to :bug_report, optional: true

  REASON_LIMIT = 500

  validates :kind, inclusion: { in: KINDS }
  validates :reason, presence: true, length: { maximum: REASON_LIMIT }

  def self.reason_error(reason)
    if reason.empty? then "Escreva o motivo."
    elsif reason.size > REASON_LIMIT then "O motivo pode ter até #{REASON_LIMIT} caracteres."
    end
  end

  def readonly? = persisted?
end
