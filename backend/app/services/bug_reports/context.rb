module BugReports
  class Context
    TOKEN = %r{token=[\w%+/=.~-]+}i
    ROOM_CODE = %r{\A(/(?:api/rooms|salas)/)[^/]+}

    SCHEMA = {
      "screen" => :text, "route" => :path, "app_version" => :text, "browser" => :text, "os" => :text, "viewport" => :text,
      "installed" => :flag, "language" => :text, "animations" => :text, "chain_mode" => :text, "realtime" => :flag,
      "catalog_version" => :text,
      "failed_requests" => [ { "method" => :text, "path" => :path, "status" => :number, "message" => :text, "request_id" => :text, "at" => :text } ],
      "console_errors" => [ { "message" => :text, "at" => :text } ],
      "duel" => { "match_id" => :number, "seq" => :number, "turn" => :number, "phase" => :text, "prompt" => :text, "events" => [ :text ] },
      "error" => { "message" => :text, "stack" => :text }
    }.freeze

    def self.call(raw) = clean(raw, SCHEMA) || {}

    def self.clean(value, rule)
      case rule
      when Hash then rule.to_h { |key, inner| [ key, clean(value[key], inner) ] }.compact if value.is_a?(Hash)
      when Array then value.filter_map { |item| clean(item, rule.first) } if value.is_a?(Array)
      when :text then value.gsub(TOKEN, "token=[apagado]") if value.is_a?(String)
      when :path then value.split(/[?#]/).first.to_s.sub(ROOM_CODE, '\1:code') if value.is_a?(String)
      when :number then value if value.is_a?(Integer)
      when :flag then value if [ true, false ].include?(value)
      end
    end
  end
end
