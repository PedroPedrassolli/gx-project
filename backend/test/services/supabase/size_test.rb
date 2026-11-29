require "test_helper"

class Supabase::SizeTest < ActiveSupport::TestCase
  it "diz o tamanho do banco e as cinco maiores tabelas" do
    report = Supabase::Size.new.report

    assert_match(/\ABanco com \d+ (bytes|kB|MB|GB)\. Maiores tabelas: (\w+ \(\d+ (bytes|kB|MB|GB)\)(, )?){5}\.\z/, report)
  end
end
