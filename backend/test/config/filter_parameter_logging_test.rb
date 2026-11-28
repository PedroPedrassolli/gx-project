require "test_helper"

class FilterParameterLoggingTest < ActiveSupport::TestCase
  it "o código da sala e o do presente não vão para o log; o código da carta na engine vai" do
    filter = ActiveSupport::ParameterFilter.new(Rails.application.config.filter_parameters)

    assert_equal({ "code" => "[FILTERED]", "engine_code" => 46986414, "password" => "[FILTERED]" },
                 filter.filter("code" => "ABC234", "engine_code" => 46986414, "password" => "duelista123"))
  end
end
