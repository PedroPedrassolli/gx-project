class Api::SessionsController < Api::BaseController
  def show
    render json: { user: current_user, csrf_token: form_authenticity_token, duel: current_duel, room: current_room,
                   maintenance: GameSettings.maintenance }
  end

  def create
    user = User.authenticate_by(email: params[:email].to_s, password: params[:password].to_s)
    unless user
      Rails.logger.warn("Login recusado.")
      return render_error(:unauthorized, "E-mail ou senha incorretos.")
    end
    return render_error(:forbidden, suspension(user)) if user.banned?

    start_new_session_for(user)
    render json: { user: }, status: :created
  end

  def destroy
    terminate_session if current_user
    head :no_content
  end

  private

  def current_duel
    match = current_user && Match.current_for(current_user)
    { match_id: match.id, room_code: match.room&.code } if match
  end

  def suspension(user)
    period = user.banned_until ? "até #{user.banned_until.strftime('%d/%m/%Y')}" : "por tempo indeterminado"
    "Sua conta está suspensa #{period}. Motivo: #{user.ban_reason}."
  end

  def current_room
    room = Room.alive.with_player(current_user).take if current_user
    { code: room.code, owner: room.owner_id == current_user.id, status: room.status } if room
  end
end
