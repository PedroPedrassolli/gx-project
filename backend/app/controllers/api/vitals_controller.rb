class Api::VitalsController < Api::BaseController
  skip_forgery_protection

  def create
    WebVital.create!(vital_attributes)
    WebVitals::Cleanup.call
    head :no_content
  end

  private

  def vital_attributes
    body = request.request_parameters
    metrics = object(body["metrics"])
    times = WebVital::TIMES.to_h { |name| [ name, number(metrics[name.upcase])&.round ] }
    { route: body["route"].to_s, device: body["device"].to_s, cls: number(metrics["CLS"]), **times, **details(object(body["details"])) }
  end

  def details(details)
    parts = WebVital::PARTS.to_h { |name| [ name, part(details[name]) ] }
    targets = WebVital::TARGETS.to_h { |name| [ name, target(details[name]) ] }
    navigation = details["navigation"] if WebVital::NAVIGATIONS.include?(details["navigation"])
    { navigation:, **parts, **targets }
  end

  def object(value) = value.is_a?(Hash) ? value : {}

  def number(value)
    value.to_f if value.is_a?(Numeric) && value.to_f.finite?
  end

  def part(value)
    milliseconds = number(value)&.round
    milliseconds if milliseconds&.between?(0, WebVital::MAX_MS)
  end

  def target(value) = (value.first(WebVital::MAX_TARGET).presence if value.is_a?(String))
end
