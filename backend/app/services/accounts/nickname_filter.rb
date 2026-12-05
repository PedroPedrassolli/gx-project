module Accounts
  module NicknameFilter
    BLOCKLIST = YAML.load_file(Rails.root.join("config/nickname_blocklist.yml")).values.flatten.freeze
    LONG_WORD = 5
    DIGITS_AS_LETTERS = { "0" => "o", "1" => "i", "3" => "e", "4" => "a", "5" => "s", "7" => "t" }.freeze

    module_function

    def clean?(nickname)
      words = words(nickname)
      joined = words.join
      BLOCKLIST.none? do |bad|
        bad.length >= LONG_WORD ? joined.include?(bad) : words.include?(bad) || joined == bad
      end
    end

    def words(nickname)
      nickname.gsub(/([a-z])([A-Z])/, '\1 \2').downcase
        .gsub(/[013457]/, DIGITS_AS_LETTERS)
        .split(/[^a-z]+/).reject(&:empty?)
    end
  end
end
