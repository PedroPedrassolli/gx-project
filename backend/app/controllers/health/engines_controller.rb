class Health::EnginesController < ApplicationController
  def show
    result = Duel::HealthCheck.run
    render json: result, status: result[:ok] ? :ok : :service_unavailable
  end
end
