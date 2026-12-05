require "test_helper"

class Catalog::TranslationsTest < ActiveSupport::TestCase
  it "dá texto em português a toda carta do pool, oficial ou nosso, e usa toda tradução nossa" do
    Catalog::Importer.new.run

    _(Card.where(text_pt: nil).pluck(:name)).must_be_empty
    _(Card.where(text_pt_unofficial: true).count).must_equal YAML.safe_load_file(Rails.root.join("db/seeds/jogo/traducoes.yml")).size
  end
end
