module Matches
  class Cleanup
    KEEP = 7.days
    BATCH = 20

    def self.call(now = Time.current)
      Match.where(status: "finished", finished_at: ...(now - KEEP)).limit(BATCH).destroy_all.size
    end
  end
end
