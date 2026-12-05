ENV["RAILS_ENV"] ||= "test"

require "simplecov"
SimpleCov.start "rails" do
  enable_coverage :branch
  minimum_coverage line: 100
  formatter SimpleCov::Formatter::MultiFormatter.new([
    SimpleCov::Formatter::HTMLFormatter,
    SimpleCov::Formatter::JSONFormatter
  ])
end

require_relative "../config/environment"
require "rails/test_help"
require "minitest/spec"
require "mocha/minitest"

Rails.root.glob("test/support/**/*.rb").each { |file| require file }

Api::BaseController.allow_forgery_protection = false

module ActiveSupport
  class TestCase
    extend Minitest::Spec::DSL

    parallelize(workers: 1)

    fixtures :all
  end
end
