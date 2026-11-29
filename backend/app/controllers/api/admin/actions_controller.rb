class Api::Admin::ActionsController < Api::Admin::BaseController
  PER_PAGE = 50

  def index
    actions = filtered.includes(:admin, :user).order(id: :desc).limit(PER_PAGE + 1).to_a
    more = actions.size > PER_PAGE
    actions = actions.first(PER_PAGE)
    render json: { data: actions.map { |action| action_json(action) }, meta: { next: (actions.last.id if more) } }
  end

  private

  def filtered
    scope = AdminAction.all
    scope = scope.where(kind: params[:kind].to_s) if params[:kind].present?
    scope = scope.where(admin_id: params[:admin_id].to_s) if params[:admin_id].present?
    scope = scope.where(user_id: params[:user_id].to_s) if params[:user_id].present?
    before = integer_param(params[:before])
    scope = scope.where(id: ...before) if before
    created_in_range(scope)
  end

  def action_json(action)
    action.slice(:id, :kind, :reason, :before, :after, :match_id, :created_at)
          .merge(admin: action.admin&.nickname, user: action.user&.nickname, user_id: action.user_id, bug_report_id: action.bug_report_id)
  end
end
