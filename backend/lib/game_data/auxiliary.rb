require "set"
require "sqlite3"

module GameData
  module Auxiliary
    FOLDERS = %w[official pre-errata unofficial].freeze
    TOKEN = 0x4000
    NUMBER = /\b\d{6,9}\b/
    CONSTANT = /^\s*((?:TOKEN|CARD)_\w+)\s*=\s*(\d+)/

    module_function

    def codes(scripts:, database:, pool:)
      db = SQLite3::Database.new(database, readonly: true)
      type = ->(code) { db.get_first_value("SELECT type FROM datas WHERE id = ?", code) }
      paths = paths(scripts)
      constants = constants(scripts)
      found = pool.flat_map { |code| cited(code, paths[code], constants) + tokens_after(code, type) }
      (found.to_set - pool).select { |code| type.call(code) }.sort
    ensure
      db&.close
    end

    def paths(scripts)
      FOLDERS.flat_map { |folder| Dir[File.join(scripts, folder, "c*.lua")] }
             .each_with_object({}) { |path, paths| paths[File.basename(path)[/\d+/].to_i] ||= path }
    end

    def constants(scripts)
      Dir[File.join(scripts, "*.lua")].each_with_object({}) do |path, constants|
        File.binread(path).scan(CONSTANT) { |name, value| constants[name] = value.to_i }
      end
    end

    def cited(code, path, constants)
      return [] unless path

      source = File.binread(path)
      source.scan(NUMBER).map(&:to_i) + source.scan(/\bid\s*\+\s*(\d+)/).map { |(step)| code + step.to_i } +
        source.scan(/\b(?:TOKEN|CARD)_\w+/).filter_map { |name| constants[name] }
    end

    def tokens_after(code, type)
      (1..).lazy.map { |step| code + step }.take_while { |next_code| type.call(next_code).to_i.anybits?(TOKEN) }.to_a
    end
  end
end
