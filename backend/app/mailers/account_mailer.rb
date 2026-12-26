class AccountMailer < ApplicationMailer
  def email_verification(user)
    @user = user
    @url = "#{Rails.configuration.x.app_url}/verificar-email?token=#{user.generate_token_for(:email_verification)}"
    mail to: user.email, subject: "Confirme seu e-mail no Duel Project"
  end

  def password_reset(user)
    @user = user
    @url = "#{Rails.configuration.x.app_url}/nova-senha?token=#{user.password_reset_token}"
    mail to: user.email, subject: "Troque sua senha do Duel Project"
  end
end
