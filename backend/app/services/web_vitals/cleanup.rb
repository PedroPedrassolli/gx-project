module WebVitals
  class Cleanup
    KEEP = 28.days
    BATCH = 500

    def self.call(now = Time.current)
      WebVital.where(id: WebVital.where(created_at: ...(now - KEEP)).limit(BATCH).select(:id)).delete_all
    end
  end
end
