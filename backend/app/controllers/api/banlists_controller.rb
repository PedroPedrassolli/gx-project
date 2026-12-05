# Banlists com o status de cada carta.
class Api::BanlistsController < Api::BaseController
  # GET /api/banlists
  def index = render_catalog(snapshot.banlists)
end
