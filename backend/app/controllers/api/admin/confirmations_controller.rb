class Api::Admin::ConfirmationsController < Api::Admin::BaseController
  def create
    return render_error(:unprocessable_content, "Senha incorreta.") unless current_user.authenticate(params[:password].to_s)

    Current.session.update!(confirmed_at: Time.current)
    head :no_content
  end
end
