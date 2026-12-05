module Duel
  class EngineCache
    Entry = Data.define(:version, :engine)

    def initialize(limit)
      @limit = limit
      @entries = {}
      @mutex = Mutex.new
    end

    def take(id, version)
      entry = @mutex.synchronize { @entries.delete(id) }
      return entry.engine if entry&.version == version

      entry&.engine&.close
      nil
    end

    def put(id, version, engine)
      removed = @mutex.synchronize do
        replaced = @entries.delete(id)
        @entries[id] = Entry.new(version:, engine:)
        oldest = @entries.shift.last if @entries.size > @limit
        [ replaced, oldest ].compact.reject { |entry| entry.engine.equal?(engine) }
      end
      removed.each { |entry| entry.engine.close }
    end

    def size
      @mutex.synchronize { @entries.size }
    end

    def clear
      entries = @mutex.synchronize { @entries.values.tap { @entries.clear } }
      entries.each { |entry| entry.engine.close }
    end
  end
end
