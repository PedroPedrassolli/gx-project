class WebVital < ApplicationRecord
  DEVICES = %w[mobile desktop].freeze
  TIMES = %w[lcp inp fcp ttfb].freeze
  METRICS = %w[lcp inp cls fcp ttfb].freeze
  MAX_MS = 60_000
  MAX_CLS = 10
  ROUTE = %r{\A/[a-z0-9/:*_-]{0,79}\z}

  validates :device, inclusion: { in: DEVICES }
  validates :route, format: { with: ROUTE }
  validates(*TIMES, numericality: { only_integer: true, in: 0..MAX_MS }, allow_nil: true)
  validates :cls, numericality: { in: 0..MAX_CLS }, allow_nil: true
  validate :measured_something

  scope :since, ->(time) { where(created_at: time..) }

  private

  def measured_something
    errors.add(:base, "nenhuma medida") if METRICS.all? { |metric| self[metric].nil? }
  end
end
