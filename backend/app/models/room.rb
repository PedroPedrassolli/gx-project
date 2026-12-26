class Room < ApplicationRecord
  CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".chars.freeze
  CODE_LENGTH = 6
  SEATS = { "1x1" => 2 }.freeze
  LISTED_FOR = 1.hour
  IDLE_FOR = 24.hours

  belongs_to :owner, class_name: "User"
  has_many :players, -> { order(:seat) }, class_name: "RoomPlayer", inverse_of: :room, dependent: :delete_all
  has_many :matches, dependent: nil

  scope :listed, -> { where(public: true, status: "waiting", updated_at: LISTED_FOR.ago..) }
  scope :idle, -> { where(status: "waiting", updated_at: ...IDLE_FOR.ago) }
  scope :alive, -> { where.not(status: "waiting").or(where(updated_at: IDLE_FOR.ago..)) }
  scope :with_player, ->(user) { where(id: RoomPlayer.where(user:).select(:room_id)) }

  validates :code, presence: true, uniqueness: true
  validates :mode, inclusion: { in: SEATS.keys }
  validates :status, inclusion: { in: %w[waiting dueling] }
  validates :decision_seconds, inclusion: { in: Matches::Clock::DECISIONS.keys }, allow_nil: true
  validates :duel_minutes, inclusion: { in: Matches::Clock::DUELS }, allow_nil: true
  validates :max_era, inclusion: { in: Card::ERAS }, allow_nil: true

  def self.new_code = Array.new(CODE_LENGTH) { CODE_CHARS.sample(random: SecureRandom) }.join

  def seats = SEATS.fetch(mode)

  def waiting? = status == "waiting"

  def expires_at = (updated_at + IDLE_FOR if waiting?)

  def idle? = waiting? && expires_at.past?

  def free_seat = ((0...seats).to_a - players.map(&:seat)).first

  def deck_errors(deck) = Decks::Validator.for(deck, banlist:, max_era:).errors
end
