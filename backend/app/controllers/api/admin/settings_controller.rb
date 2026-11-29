class Api::Admin::SettingsController < Api::Admin::BaseController
  before_action :require_recent_password, only: %i[update destroy]

  rescue_from GameSettings::Invalid do |error|
    render_error(:unprocessable_content, error.message)
  end

  rescue_from GameSettings::Conflict do |error|
    render_error(:conflict, error.message)
  end

  def index = render(json: { data: GameSettings.listing })

  def update
    value = params.permit(value: {})[:value]&.to_h
    GameSettings.update!(params[:key].to_s, value, admin: current_user, reason: params[:reason], version: integer_param(params[:version]))
    index
  end

  def destroy
    GameSettings.reset!(params[:key].to_s, admin: current_user, reason: params[:reason], version: integer_param(params[:version]))
    index
  end
end
