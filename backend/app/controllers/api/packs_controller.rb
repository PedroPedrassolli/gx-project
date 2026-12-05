class Api::PacksController < Api::BaseController
  def index = render_catalog(snapshot.packs)
end
