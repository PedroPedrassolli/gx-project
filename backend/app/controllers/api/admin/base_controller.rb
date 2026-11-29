class Api::Admin::BaseController < Api::BaseController
  before_action :require_admin

  rescue_from Admin::Moderation::Refused do |error|
    render_error(:unprocessable_content, error.message)
  end

  private

  def require_admin
    return require_authentication unless current_user

    render_error(:forbidden, "Só quem é admin pode ver isto.") unless current_user.admin?
  end

  def require_recent_password
    render_error(:precondition_required, "Confirme sua senha para continuar.") unless Current.session.recently_confirmed?
  end

  def moderation = Admin::Moderation.new(current_user, params[:reason])

  def created_in_range(scope)
    from = day(params[:from])&.beginning_of_day
    to = day(params[:to])&.end_of_day
    from || to ? scope.where(created_at: from..to) : scope
  end

  def day(value)
    Date.iso8601(value.to_s) if value.present?
  rescue Date::Error
    nil
  end
end
