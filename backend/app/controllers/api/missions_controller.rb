class Api::MissionsController < Api::BaseController
  before_action :require_authentication

  def index
    render json: { data: Economy::Missions.new(current_user).progress, meta: { hint: Economy::AntiFarm.mission_hint } }
  end
end
