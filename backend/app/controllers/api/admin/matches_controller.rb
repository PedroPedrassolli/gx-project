class Api::Admin::MatchesController < Api::Admin::BaseController
  before_action :require_recent_password

  def finish
    moderation.end_match!(Match.find(params[:id].to_s))
    head :no_content
  end
end
