class Api::BugReportsController < Api::BaseController
  def create
    if current_user && BugReport.hourly_limit_reached?(current_user)
      return render_error(:too_many_requests, "Você mandou #{BugReport::PER_HOUR} reports na última hora. Espere um pouco e tente de novo.")
    end

    report = BugReport.new(report_attributes)
    return render_error(:unprocessable_content, "Confira os campos.", report.errors.to_hash) unless report.save

    BugReports::Cleanup.call
    BugReports::Slack.notify(report)
    render json: { data: { id: report.id } }, status: :created
  end

  private

  def report_attributes
    body = request.request_parameters
    { user: current_user, reason: body["reason"], note: body["note"], card_id: integer_param(body["card_id"]),
      context: BugReports::Context.call(body["context"]), user_agent: request.user_agent, request_id: request.request_id }
  end
end
