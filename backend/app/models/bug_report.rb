class BugReport < ApplicationRecord
  REASONS = {
    "card_rules" => "Carta com efeito ou regra errada",
    "card_text" => "Texto ou tradução errada",
    "card_image" => "Imagem da carta errada ou faltando",
    "screen" => "Tela quebrada ou difícil de usar",
    "error" => "Erro ou travou",
    "duel" => "Algo estranho no duelo",
    "other" => "Outro"
  }.freeze
  STATES = %w[new seen resolved discarded].freeze
  CLOSED_STATES = %w[resolved discarded].freeze
  NOTE_LIMIT = 1_000
  ADMIN_NOTE_LIMIT = 2_000
  CONTEXT_LIMIT = 16.kilobytes
  USER_AGENT_LIMIT = 500
  PER_HOUR = 5

  belongs_to :user, optional: true
  belongs_to :card, optional: true
  belongs_to :match, optional: true
  has_many :admin_actions, dependent: nil

  normalizes :note, :admin_note, with: ->(text) { PlainText.block(text) }, apply_to_nil: true
  normalizes :user_agent, with: ->(text) { text.to_s[0, USER_AGENT_LIMIT] }, apply_to_nil: true

  validates :reason, inclusion: { in: REASONS.keys }
  validates :state, inclusion: { in: STATES }
  validates :note, length: { maximum: NOTE_LIMIT }
  validates :note, presence: { message: :describe }, if: -> { reason == "other" }
  validates :admin_note, length: { maximum: ADMIN_NOTE_LIMIT }
  validates :card, presence: { message: :not_found }, if: -> { card_id }
  validate :context_must_fit

  before_validation :link_match, on: :create
  before_save :stamp_closed_at, if: :state_changed?

  scope :closed_before, ->(time) { where(state: CLOSED_STATES, closed_at: ...time) }

  def self.hourly_limit_reached?(user) = where(user:, created_at: 1.hour.ago..).count >= PER_HOUR

  private

  def context_must_fit
    errors.add(:context, :too_large) if context.to_json.bytesize > CONTEXT_LIMIT
  end

  def link_match
    match_id = context.dig("duel", "match_id")
    self.match = Match.joins(:players).find_by(id: match_id, match_players: { user_id: }) if user_id && match_id
  end

  def stamp_closed_at
    self.closed_at = (Time.current if CLOSED_STATES.include?(state))
  end
end
