class FixedRandom
  def initialize(value) = @value = value

  def rand(limit = nil)
    case limit
    when nil then @value
    when Range then limit.first
    else 0
    end
  end
end
