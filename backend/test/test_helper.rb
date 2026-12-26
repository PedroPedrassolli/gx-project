ENV["RAILS_ENV"] ||= "test"

require "simplecov"
SimpleCov.start "rails" do
  enable_coverage :branch
  minimum_coverage line: 100 unless ENV.key?("DUELOS")
  formatter SimpleCov::Formatter::MultiFormatter.new([
    SimpleCov::Formatter::HTMLFormatter,
    SimpleCov::Formatter::JSONFormatter
  ])
end

require_relative "../config/environment"
require "rails/test_help"
require "minitest/spec"
require "mocha/minitest"

module NamedSpecs
  def create(name, desc) = super.tap { |spec| NamedSpecs.const_set("Spec#{NamedSpecs.constants.size}", spec) }
end
Minitest::Spec::DSL.prepend(NamedSpecs)

Rails.root.glob("test/support/**/*.rb").each { |file| require file }

Api::BaseController.allow_forgery_protection = false

module ActiveSupport
  class TestCase
    extend Minitest::Spec::DSL

    parallelize(workers: :number_of_processors)
    parallelize_setup { |worker| SimpleCov.command_name "testes-#{worker}" }
    parallelize_teardown { SimpleCov.result }

    fixtures :all
  end
end
