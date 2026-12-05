class Api::BanlistsController < Api::BaseController
  def index = render_catalog(snapshot.banlists)
end
