class Api::Admin::VitalsController < Api::Admin::BaseController
  PERIODS = [ 7, 28 ].freeze

  def index
    days = PERIODS.include?(integer_param(params[:days])) ? integer_param(params[:days]) : PERIODS.first
    device = params[:device] if WebVital::DEVICES.include?(params[:device])
    render json: { data: WebVitals::Summary.call(days:, device:), meta: { days:, device: } }
  end
end
