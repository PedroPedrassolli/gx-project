module Rooms
  class Cleanup
    BATCH = 20

    def self.call = Room.idle.limit(BATCH).destroy_all.size
  end
end
