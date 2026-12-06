module WebVitals
  module Summary
    P75 = {
      "lcp" => "percentile_cont(0.75) WITHIN GROUP (ORDER BY lcp)",
      "inp" => "percentile_cont(0.75) WITHIN GROUP (ORDER BY inp)",
      "cls" => "percentile_cont(0.75) WITHIN GROUP (ORDER BY cls)",
      "fcp" => "percentile_cont(0.75) WITHIN GROUP (ORDER BY fcp)",
      "ttfb" => "percentile_cont(0.75) WITHIN GROUP (ORDER BY ttfb)"
    }.freeze
    COUNTS = WebVital::METRICS.to_h { |metric| [ metric, "count(#{metric})" ] }.freeze

    module_function

    def call(days:, device: nil, now: Time.current)
      scope = WebVital.since(now - days.days)
      scope = scope.where(device:) if device
      columns = WebVital::METRICS.flat_map { |metric| [ Arel.sql(P75[metric]), Arel.sql(COUNTS[metric]) ] }
      scope.group(:route).order(Arel.sql("count(*) DESC"), :route)
           .pluck(:route, Arel.sql("count(*)"), *columns).map { |route, visits, *values| row(route, visits, values) }
    end

    def row(route, visits, values)
      metrics = WebVital::METRICS.each_with_index.to_h do |metric, index|
        p75, count = values[index * 2, 2]
        [ metric, { p75: rounded(metric, p75), count: } ]
      end
      { route:, visits:, metrics: }
    end

    def rounded(metric, value)
      return if value.nil?

      metric == "cls" ? value.round(3) : value.round
    end
  end
end
