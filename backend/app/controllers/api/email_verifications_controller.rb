class Api::EmailVerificationsController < Api::BaseController
  before_action :require_authentication, only: :create

  def create
    return render_error(:unprocessable_content, "Seu e-mail já está confirmado.") if current_user.email_verified_at
    unless Accounts::Mailing.deliver(AccountMailer.email_verification(current_user))
      return render_error(:service_unavailable, "Não deu para enviar agora. Tente de novo mais tarde.")
    end

    head :accepted
  end

  def update
    user = User.find_by_token_for(:email_verification, params[:token].to_s)
    return render_error(:unprocessable_content, "Link vencido ou inválido. Peça outro e-mail.") unless user

    user.update!(email_verified_at: Time.current) unless user.email_verified_at
    render json: { user: }
  end
end
