module Duel
  class HealthCheck
    RECORDING = Rails.root.join("app/services/duel/health_check_duel.json")

    def self.recording
      @recording ||= JSON.parse(File.read(RECORDING), symbolize_names: true)
    end

    def self.run
      duel = recording
      responses = duel[:responses].map { |hex| [ hex ].pack("H*") }
      id = "health-check-#{SecureRandom.uuid}"
      _, cold_ms = measure_last(duel, id, responses[0...-1])
      messages, warm_ms = measure_last(duel, id, responses)
      winner = winner_of(messages)
      { ok: winner == duel[:winner], responses: responses.size, winner:, cold_ms:, warm_ms:, **runtime }
    rescue Engine::Error, Session::InvalidResponse => error
      { ok: false, error: error.message }
    end

    def self.runtime
      yjit = defined?(RubyVM::YJIT) ? RubyVM::YJIT.enabled? : false
      { yjit:, jemalloc: jemalloc?, timeslice_ms: ENV["RUBY_THREAD_TIMESLICE"].to_i }
    end

    def self.jemalloc?
      maps = "/proc/self/maps"
      File.exist?(maps) && File.read(maps).include?("libjemalloc")
    end

    def self.session(duel, id, responses)
      Session.new(id:, seed: duel[:seed], decks: duel[:decks], responses:)
    end

    def self.measure_last(duel, id, responses)
      measure { session(duel, id, responses[0...-1]).respond(responses[-1]) }
    end

    def self.measure
      started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
      result = yield
      [ result, ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started) * 1000).round(2) ]
    end

    def self.winner_of(messages)
      message = messages.find { |item| item.type == MessageParser::WIN }
      message && MessageParser.win(message)[:player]
    end

    private_class_method :session, :measure_last, :measure, :winner_of, :jemalloc?
  end
end
