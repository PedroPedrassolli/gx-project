require "test_helper"
require "puma"
require "puma/configuration"

class PumaTest < ActiveSupport::TestCase
  it "o servidor recusa corpo maior que 256 KB antes de ler" do
    config = Puma::Configuration.new(config_files: [ Rails.root.join("config/puma.rb").to_s ])
    config.respond_to?(:clamp) ? config.clamp : config.load

    _(config.options[:http_content_length_limit]).must_equal 256.kilobytes
    _(Decks::Import::MAX_BYTES * 4).must_be :<, 256.kilobytes
  end
end
