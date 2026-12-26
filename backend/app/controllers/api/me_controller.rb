class Api::MeController < Api::BaseController
  before_action :require_authentication

  def export
    send_data JSON.pretty_generate(Accounts::DataExport.new(current_user).as_json),
              filename: "duel-project-meus-dados.json", type: "application/json"
  end

  DP_PAGE = 20

  def profile = render(json: { data: Accounts::Profile.new(current_user) })

  def avatar
    Accounts::Avatars.new(current_user).choose!(params[:avatar])
    render json: { user: current_user }
  rescue Accounts::Avatars::Refused => error
    render_error(:unprocessable_content, error.message)
  end

  def dp
    rows = current_user.dp_transactions.order(id: :desc)
    before = integer_param(params[:before])
    rows = rows.where(id: ...before) if before
    page = rows.limit(DP_PAGE + 1).to_a
    render json: { data: page.first(DP_PAGE).map { |row| row.slice(:id, :amount, :balance_after, :reason, :note, :created_at) },
                   meta: { next: (page[DP_PAGE - 1].id if page.size > DP_PAGE) } }
  end

  def destroy
    unless current_user.authenticate(params[:password].to_s)
      return render_error(:unprocessable_content, "Confira a senha.", { password: [ I18n.t("errors.messages.confirmation") ] })
    end

    Matches::Forfeit.call(current_user)
    Rooms::Departure.leave(current_user)
    current_user.destroy!
    cookies.delete(:session_id)
    head :no_content
  end
end
