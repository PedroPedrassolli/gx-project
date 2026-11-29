module BugReports
  class Cleanup
    KEEP = 90.days
    BATCH = 50

    def self.call(now = Time.current)
      BugReport.where(id: BugReport.closed_before(now - KEEP).limit(BATCH).select(:id)).delete_all
    end
  end
end
