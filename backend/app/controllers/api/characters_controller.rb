class Api::CharactersController < Api::BaseController
  include RoomReplacement

  before_action :require_authentication
  before_action(only: :duel) { require_switch("characters") }

  def index
    progress = Characters::Progress.new(current_user)
    roster = Characters::Roster.all
    signatures = Card.where(name: roster.map(&:signature)).index_by(&:name)
    characters = roster.map { |character| character_json(character, progress, signatures[character.signature]) }
    render json: { data: { characters:, starters: Decks::EraStarter.listing(current_user) } }
  end

  def duel
    character = Characters::Roster.find(params.expect(:id)) || raise(ActiveRecord::RecordNotFound)
    deck = current_user.decks.find(params.expect(:deck_id))
    match = Characters::Challenge.new(current_user, character, deck, replace: replace?).call
    render json: { data: { match_id: match.id } }, status: :created
  rescue Characters::Challenge::Refused => error
    render_error(:unprocessable_content, error.message)
  end

  private

  def character_json(character, progress, card)
    wins = progress.wins(character)
    unlocked = progress.unlocked?(character)
    { id: character.id, era: character.era, era_bonus: GameSettings.era_bonus, position: character.position, name: character.name, description: character.description,
      group: character.group.to_h.slice(:id, :name, :short), deck: character.deck.name, level: character.deck.level, bonus: character.victory_bonus,
      signature: card&.summary,
      wins:, status: status(wins, unlocked),
      unlock_hint: ("Vença #{Characters::Roster.before(character).name} para liberar." unless unlocked) }.compact
  end

  def status(wins, unlocked)
    return "beaten" if wins.positive?

    unlocked ? "unlocked" : "locked"
  end
end
