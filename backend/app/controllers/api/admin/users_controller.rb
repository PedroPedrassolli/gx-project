class Api::Admin::UsersController < Api::Admin::BaseController
  LIMIT = 50
  RECENT = 20

  before_action :set_user, only: %i[show ban unban dp]
  before_action :require_recent_password, only: %i[ban unban dp]

  def index
    users = search.order(:nickname).limit(LIMIT).to_a
    balances = latest_balances(users.map(&:id))
    logins = Session.where(user_id: users.map(&:id)).group(:user_id).maximum(:created_at)
    render json: { data: users.map { |user| summary(user, balances.fetch(user.id, 0), logins[user.id]) } }
  end

  def show = render(json: { data: detail })

  def ban
    until_time = ban_until
    return render_error(:unprocessable_content, "Escolha uma data válida para o fim do banimento.") if until_time == :invalid

    moderation.ban!(@user, until_time)
    render json: { data: detail }
  end

  def unban
    moderation.unban!(@user)
    render json: { data: detail }
  end

  def dp
    moderation.adjust_dp!(@user, Integer(params[:amount].to_s, exception: false).to_i)
    render json: { data: detail }
  end

  private

  def set_user
    @user = User.find(params[:id].to_s)
  end

  def search
    query = I18n.transliterate(params[:q].to_s.strip).downcase
    return User.all if query.empty?

    pattern = "%#{User.sanitize_sql_like(query)}%"
    User.where("lower(nickname) LIKE :pattern OR email LIKE :pattern", pattern:)
  end

  def ban_until
    return if params[:until].blank?

    Date.iso8601(params[:until].to_s).in_time_zone.end_of_day
  rescue Date::Error
    :invalid
  end

  def latest_balances(user_ids)
    DpTransaction.where(user_id: user_ids).select("DISTINCT ON (user_id) user_id, balance_after").order(:user_id, id: :desc)
                 .to_h { |row| [ row.user_id, row.balance_after ] }
  end

  def summary(user, dp, last_login_at)
    user.slice(:id, :nickname, :email, :role, :level, :created_at)
        .merge(dp:, last_login_at:, email_verified: user.email_verified_at.present?, banned: ban_json(user))
  end

  def ban_json(user) = ({ at: user.banned_at, until: user.banned_until, reason: user.ban_reason } if user.banned?)

  def detail
    user = @user.reload
    { user: summary(user, Economy::Ledger.balance(user), user.sessions.maximum(:created_at)),
      decks: user.decks.order(:name).map { |deck| deck.slice(:id, :name, :updated_at) },
      collection: { cards: user.collection_cards.count, copies: user.collection_cards.sum(:quantity) },
      matches: recent_matches(user),
      dp: user.dp_transactions.order(id: :desc).limit(RECENT).map { |row| row.slice(:amount, :balance_after, :reason, :note, :created_at) },
      characters: user.character_wins.order(:created_at).map { |row| character_json(row) },
      actions: user.admin_actions.includes(:admin).order(id: :desc).limit(RECENT).map { |action| action_json(action) } }
  end

  def recent_matches(user)
    matches = Match.joins(:players).where(match_players: { user_id: user.id }).includes(players: :user).order(started_at: :desc).limit(10)
    matches.map do |match|
      me, other = match.players.partition { |player| player.user_id == user.id }.map(&:first)
      match.slice(:id, :status, :finish_reason, :started_at, :finished_at)
           .merge(won: (match.winner_team == me.team unless match.winner_team.nil?), opponent: opponent_name(other))
    end
  end

  def opponent_name(player)
    return unless player

    player.user&.nickname || Characters::Roster.find(player.character)&.name || player.character
  end

  def character_json(row) = { name: Characters::Roster.find(row.character)&.name || row.character, wins: row.wins, first_win_at: row.created_at }

  def action_json(action) = action.slice(:id, :kind, :reason, :before, :after, :created_at).merge(admin: action.admin&.nickname)
end
