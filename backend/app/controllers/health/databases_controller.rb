class Health::DatabasesController < ApplicationController
  def show
    ActiveRecord::Base.connection.select_value("SELECT 1")
    render plain: "ok"
  rescue ActiveRecord::ActiveRecordError => error
    Rails.logger.warn("banco indisponível: #{error.class}")
    render plain: "banco indisponível", status: :service_unavailable
  end
end
