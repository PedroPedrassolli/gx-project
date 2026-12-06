class Api::VitalsController < Api::BaseController
  skip_forgery_protection

  def create
    vital = WebVital.new(vital_attributes)
    return render_error(:unprocessable_content, "Confira os campos.", vital.errors.to_hash) unless vital.save

    WebVitals::Cleanup.call
    head :no_content
  end

  private

  def vital_attributes
    body = request.request_parameters
    metrics = body["metrics"].is_a?(Hash) ? body["metrics"] : {}
    times = WebVital::TIMES.to_h { |name| [ name, number(metrics[name.upcase])&.round ] }
    { route: body["route"].to_s, device: body["device"].to_s, cls: number(metrics["CLS"]), **times }
  end

  def number(value)
    value.to_f if value.is_a?(Numeric) && value.to_f.finite?
  end
end
