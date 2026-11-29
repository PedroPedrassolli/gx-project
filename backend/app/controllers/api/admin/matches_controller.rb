class Api::Admin::MatchesController < Api::Admin::BaseController
  before_action :require_recent_password

  def finish
    moderation.end_match!(Match.find(params.expect(:id)))
    head :no_content
  end
end
