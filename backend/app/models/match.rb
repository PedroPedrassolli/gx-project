class Match < ApplicationRecord
  belongs_to :room, optional: true
  has_many :players, -> { order(:team) }, class_name: "MatchPlayer", inverse_of: :match, dependent: :delete_all
  has_many :responses, -> { order(:seq) }, class_name: "MatchResponse", inverse_of: :match, dependent: :delete_all

  validates :status, inclusion: { in: %w[dueling finished] }

  def self.current_for(user)
    includes(:room).joins(room: :players).find_by(status: "dueling", room_players: { user_id: user.id }) || against_character(user)
  end

  def self.against_character(user) = joins(:players).find_by(status: "dueling", room_id: nil, match_players: { user_id: user.id })

  def start!
    update!(pendulum: Duel::Engine.pendulum?(players.flat_map(&:codes)))
    Matches::Game.new(self).start!
  end

  def dueling? = status == "dueling"

  def bot = players.find { |player| player.character.present? }

  def ends_at = duel_minutes && started_at + duel_minutes.minutes
end
