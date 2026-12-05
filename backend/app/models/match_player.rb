class MatchPlayer < ApplicationRecord
  EMOTES = %w[hello luck nice think oops gg].freeze
  EMOTE_EVERY = 3.seconds
  EMOTE_SHOWN = 8.seconds
  CHAIN_MODES = %w[auto always never].freeze

  belongs_to :match
  belongs_to :user, optional: true

  validates :chain_mode, inclusion: { in: CHAIN_MODES }
  validates :self_chain, :choose_order, inclusion: { in: [ true, false ] }

  def emoted_within?(period) = emote_at.present? && emote_at > period.ago
end
