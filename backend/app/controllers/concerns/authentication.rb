module Authentication
  extend ActiveSupport::Concern

  private

  def current_user
    Current.session ||= find_session_by_cookie
    Current.user
  end

  def require_authentication
    render_error(:unauthorized, "Entre na sua conta para continuar.") unless current_user
  end

  def find_session_by_cookie
    session = Session.active.find_by(id: cookies.signed[:session_id]) if cookies.signed[:session_id]
    session unless session&.user&.banned?
  end

  def start_new_session_for(user)
    reset_session
    user.sessions.expired.delete_all
    Current.session = user.sessions.create!
    cookies.signed[:session_id] = {
      value: Current.session.id, expires: Session::DURATION.from_now,
      httponly: true, same_site: :lax, secure: Rails.env.production?
    }
  end

  def terminate_session
    Current.session&.destroy
    cookies.delete(:session_id)
    reset_session
  end
end
