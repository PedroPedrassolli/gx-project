require "test_helper"

class BugReports::CleanupTest < ActiveSupport::TestCase
  def report(state, closed_at = nil) = BugReport.create!(reason: "screen", state:).tap { |record| record.update_columns(closed_at:) }

  it "apaga o resolvido e o descartado depois de 90 dias fechados, e só eles" do
    now = Time.zone.local(2026, 11, 28, 12)
    old_resolved = report("resolved", now - 91.days)
    old_discarded = report("discarded", now - 90.days - 1.minute)
    kept = [ report("resolved", now - 89.days), report("new"), report("seen") ]
    AdminAction.create!(kind: "bug_report", reason: "Report nº #{old_resolved.id}", bug_report: old_resolved)

    assert_equal 2, BugReports::Cleanup.call(now)
    assert_equal kept.map(&:id).sort, BugReport.ids.sort
    assert_not BugReport.exists?(old_discarded.id)
    assert_nil AdminAction.sole.bug_report_id
  end

  it "apaga aos poucos" do
    now = Time.current
    (BugReports::Cleanup::BATCH + 1).times { report("discarded", now - 100.days) }

    assert_equal BugReports::Cleanup::BATCH, BugReports::Cleanup.call(now)
    assert_equal 1, BugReport.count
  end
end
