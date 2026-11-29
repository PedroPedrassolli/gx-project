class Api::Admin::BugReportsController < Api::Admin::BaseController
  PER_PAGE = 50

  before_action :set_report, only: %i[show update]

  def index
    reports = filtered.includes(:card, :user).order(id: :desc).limit(PER_PAGE + 1).to_a
    more = reports.size > PER_PAGE
    reports = reports.first(PER_PAGE)
    render json: { data: reports.map { |report| summary(report) }, meta: { next: (reports.last.id if more), counts: } }
  end

  def show = render(json: { data: detail })

  def update
    @report.assign_attributes(params.permit(:state, :admin_note))
    changes = @report.changes.slice("state", "admin_note")
    return render(json: { data: detail }) if changes.empty?
    return render_error(:unprocessable_content, "Confira os campos.", @report.errors.to_hash) unless @report.valid?

    BugReport.transaction do
      @report.save!
      AdminAction.create!(admin: current_user, bug_report: @report, kind: "bug_report", reason: "Report nº #{@report.id}",
                          before: changes.transform_values(&:first), after: changes.transform_values(&:last))
    end
    render json: { data: detail }
  end

  private

  def set_report
    @report = BugReport.find(params.expect(:id))
  end

  def filtered
    scope = BugReport.all
    scope = scope.where(state: params[:state].to_s) if params[:state].present?
    scope = scope.where(reason: params[:reason].to_s) if params[:reason].present?
    card_id = integer_param(params[:card_id])
    scope = scope.where(card_id:) if card_id
    before = integer_param(params[:before])
    scope = scope.where(id: ...before) if before
    created_in_range(scope)
  end

  def counts = BugReport::STATES.index_with(0).merge(BugReport.group(:state).count)

  def summary(report)
    report.slice(:id, :state, :reason, :note, :created_at)
          .merge(route: report.context["route"], card: report.card&.slice(:id, :name), user: report.user&.slice(:id, :nickname))
  end

  def detail
    summary(@report).merge(@report.slice(:admin_note, :context, :user_agent, :request_id, :updated_at, :closed_at))
                    .merge(match: match_json, history:)
  end

  def match_json
    return unless @report.match_id

    { id: @report.match_id, team: MatchPlayer.where(match_id: @report.match_id, user_id: @report.user_id).pick(:team) }
  end

  def history
    @report.admin_actions.includes(:admin).order(:id).map do |action|
      action.slice(:kind, :before, :after, :created_at).merge(admin: action.admin&.nickname)
    end
  end
end
