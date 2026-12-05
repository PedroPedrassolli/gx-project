class Api::CardsController < Api::BaseController
  FILTERS = %i[q card_type property attribute race monster_type level atk_min atk_max def_min def_max pack sort order].freeze

  def index
    return unless catalog_stale?

    filters = params.permit(*FILTERS).to_h.symbolize_keys.transform_values { |value| value.to_s[0, 100] }
    cards = snapshot.search(filters)
    render json: { data: cards, meta: { total: cards.size, version: snapshot.version } }
  end

  def details = render_catalog(snapshot.details)

  def show
    card = snapshot.card(params[:id]) or raise ActiveRecord::RecordNotFound
    render json: { data: card } if catalog_stale?
  end
end
