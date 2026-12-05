# Pacotes da loja, na ordem do jogo, com a regra de disponibilidade.
class Api::PacksController < Api::BaseController
  # GET /api/packs
  def index = render_catalog(snapshot.packs)
end
