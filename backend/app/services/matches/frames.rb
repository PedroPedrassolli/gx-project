module Matches
  class Frames
    LIMIT = 60
    QUIET = %w[phase turn].freeze

    attr_reader :list

    def initialize(limit = LIMIT)
      @limit = limit
      @list = []
    end

    def add(new_events)
      return if new_events.all? { |event| QUIET.include?(event[:type]) }

      count = new_events.size
      if @list.size >= @limit
        @list.pop
        count += @last_count
      end
      @last_count = count
      @list << yield(count)
    end
  end
end
