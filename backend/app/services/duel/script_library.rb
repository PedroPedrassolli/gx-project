module Duel
  class ScriptLibrary
    FOLDERS = [ "", "official", "pre-errata", "unofficial" ].freeze

    def self.default
      new(Rails.root.join("vendor/engine/CardScripts"))
    end

    def initialize(root)
      @root = root.to_s
      @contents = {}
      @mutex = Mutex.new
    end

    def read(name)
      key = File.basename(name)
      @mutex.synchronize do
        return @contents[key] if @contents.key?(key)

        @contents[key] = load(key)
      end
    end

    private

    def load(key)
      path = FOLDERS.map { |folder| File.join(@root, folder, key) }.find { |candidate| File.file?(candidate) }
      path && File.binread(path)
    end
  end
end
