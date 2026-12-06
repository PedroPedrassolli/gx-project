module Economy
  module Level
    DP_PER_LEVEL = 1200
    MAX = 99

    module_function

    def for(dp_earned) = (1 + (dp_earned / DP_PER_LEVEL)).clamp(1, MAX)
  end
end
