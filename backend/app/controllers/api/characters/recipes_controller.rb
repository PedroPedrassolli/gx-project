class Api::Characters::RecipesController < Api::BaseController
  before_action :require_authentication
  before_action :set_recipe, except: :index
  rescue_from Decks::Recipe::Refused, with: :refused

  def index
    render json: { data: Decks::RecipeStock.new(current_user).all }
  end

  def show
    render json: { data: @recipe.preview }
  end

  def create
    return render_error(:unprocessable_content, "Confira o deck.", @recipe.deck.errors.to_hash) unless @recipe.save

    render json: { data: { deck_id: @recipe.deck.id, name: @recipe.deck.name, missing: @recipe.missing } }, status: :created
  end

  private

  def set_recipe
    character = ::Characters::Roster.find(params.expect(:id)) || raise(ActiveRecord::RecordNotFound)
    @recipe = Decks::Recipe.new(current_user, character)
  end

  def refused(error) = render_error(:unprocessable_content, error.message)
end
