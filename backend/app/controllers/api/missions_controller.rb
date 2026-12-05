class Api::MissionsController < Api::BaseController
  before_action :require_authentication

  def index
    render json: { data: Economy::Missions.new(current_user).progress }
  end
end
