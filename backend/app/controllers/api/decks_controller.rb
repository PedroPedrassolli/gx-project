class Api::DecksController < Api::BaseController
  before_action :require_authentication
  before_action :set_deck, only: %i[show update destroy export]
  around_action :within_deck_limit, only: %i[create import]

  class InvalidCards < StandardError; end
  rescue_from InvalidCards do
    render_error(:unprocessable_content, "Confira o deck.", { cards: [ "precisa ser uma lista de até #{Decks::Editor::MAX_ROWS} cartas" ] })
  end

  def index
    decks = current_user.decks.order(:name).includes(deck_cards: :card).to_a
    validators = Decks::Validator.for_decks(current_user, decks)
    render json: { data: decks.map { |deck| summary(deck, validators.fetch(deck.id)) } }
  end

  def show
    render json: { data: detail(@deck) }
  end

  def create
    save(current_user.decks.build, :created)
  end

  def update
    save(@deck, :ok)
  end

  def destroy
    @deck.destroy
    head :no_content
  end

  def validate
    entries = Decks::Editor.merge(card_params.to_a).map { |row| Decks::Entry.new(**row) }
    validator = Decks::Validator.build(current_user, entries)
    render json: { data: { valid: validator.valid?, errors: validator.errors } }
  end

  def build
    render json: { data: Decks::AutoBuild.new(current_user, Decks::Editor.merge(card_params.to_a)).call }
  rescue Decks::AutoBuild::Refused => error
    render_error(:unprocessable_content, error.message)
  end

  def import
    import = Decks::Import.new(current_user, params.permit(:name, :kind, :content))
    if import.save
      render json: { data: detail(import.deck), meta: { warnings: import.warnings } }, status: :created
    else
      render_error(:unprocessable_content, import.error || "Confira o deck.", import.deck.errors.to_hash.presence)
    end
  end

  def export
    rows = @deck.deck_cards.includes(:card).order(:id)
    case params[:format]
    when "ydk"
      file = Decks::Ydk.dump(rows.map { |row| { section: row.section, code: row.card.passcode || row.card.engine_code, quantity: row.quantity } })
    when "txt"
      file = Decks::Text.dump(rows.map { |row| { section: row.section, name: row.card.name, quantity: row.quantity, destiny: row.destiny } })
    else
      return not_found
    end
    send_data file, filename: "#{@deck.name}.#{params[:format]}", type: "text/plain"
  end

  private

  def within_deck_limit
    current_user.with_lock do
      next yield if current_user.decks.count < Deck::LIMIT_PER_USER

      render_error(:unprocessable_content, "Você chegou ao limite de #{Deck::LIMIT_PER_USER} decks.")
    end
  end

  def set_deck
    @deck = current_user.decks.find(params.expect(:id))
  end

  def card_params
    rows = params[:cards]
    return if rows.nil?
    raise InvalidCards unless rows.is_a?(Array) && rows.size <= Decks::Editor::MAX_ROWS && rows.all?(ActionController::Parameters)

    rows.map { |row| row.permit(:card_id, :section, :quantity, :destiny).to_h.symbolize_keys }
  end

  def save(deck, status)
    if Decks::Editor.new(deck).save(name: params[:name], cards: card_params, sleeve: params[:sleeve]&.to_s)
      render json: { data: detail(deck) }, status:
    else
      render_error(:unprocessable_content, "Confira o deck.", deck.errors.to_hash)
    end
  end

  def summary(deck, validator)
    counts = DeckCard::SECTIONS.index_with { |section| deck.deck_cards.select { |row| row.section == section }.sum(&:quantity) }
    { id: deck.id, name: deck.name, updated_at: deck.updated_at, last_used_at: deck.last_used_at, counts:, valid: validator.valid?,
      cover: Decks::Cover.of(deck), **Decks::Era.json(deck, current_user) }.merge(Decks::Sleeve.json(deck.sleeve))
  end

  def detail(deck)
    validator = Decks::Validator.for(deck)
    cards = deck.deck_cards.order(:id).map { |row| row.slice(:card_id, :section, :quantity, :destiny) }
    { id: deck.id, name: deck.name, updated_at: deck.updated_at, cards:, valid: validator.valid?, errors: validator.errors }
      .merge(Decks::Sleeve.json(deck.sleeve))
  end
end
