class Api::RealtimeTokensController < Api::BaseController
  before_action :require_authentication

  def create
    key = ENV["ABLY_API_KEY"]
    return render_error(:service_unavailable, "O tempo real está desligado.") if key.blank?

    render json: { data: Realtime::TokenRequest.new(key).for_user(current_user.id) }
  end
end
