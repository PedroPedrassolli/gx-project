# Um duelista da partida, com o deck do jeito que entrou no duelo (já embaralhado).
class MatchPlayer < ApplicationRecord
  # As frases da mesa (escopo 3.7: sem chat livre, só emotes; GXP-83). O texto de cada uma fica
  # no front (duel/emotes.ts).
  EMOTES = %w[hello luck nice think oops gg].freeze
  # Uma frase a cada tanto, e por quanto tempo a última aparece na mesa de quem consulta.
  EMOTE_EVERY = 3.seconds
  EMOTE_SHOWN = 8.seconds
  # O modo da corrente (GXP-145): "auto" só pergunta quando alguma carta tem motivo para
  # responder (GXP-143), "always" pergunta em toda janela (GXP-84) e "never" só na obrigatória.
  CHAIN_MODES = %w[auto always never].freeze

  belongs_to :match
  # Sem dono quando a conta foi apagada.
  belongs_to :user, optional: true

  validates :chain_mode, inclusion: { in: CHAIN_MODES }
  validates :self_chain, :choose_order, inclusion: { in: [ true, false ] }

  def emoted_within?(period) = emote_at.present? && emote_at > period.ago
end
