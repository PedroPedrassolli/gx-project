require "test_helper"

class Decks::EraTest < ActiveSupport::TestCase
  it "o deck é da época da carta mais nova dele" do
    _(Decks::Era.of(%w[gx gx])).must_equal "gx"
    _(Decks::Era.of(%w[gx zexal dm 5ds])).must_equal "zexal"
  end

  it "só com cartas do DM, é do DM" do
    _(Decks::Era.of(%w[dm dm])).must_equal "dm"
    _(Decks::Era.of(%w[dm gx])).must_equal "gx"
  end

  it "sem nenhuma carta conhecida, conta como um deck do GX" do
    _(Decks::Era.of([])).must_equal "gx"
  end

  it "conta quantas épocas o deck está atrás do rival, e nunca menos que zero" do
    _(Decks::Era.behind("gx", "arcv")).must_equal 3
    _(Decks::Era.behind("5ds", "zexal")).must_equal 1
    _(Decks::Era.behind("arcv", "arcv")).must_equal 0
    _(Decks::Era.behind("arcv", "gx")).must_equal 0
    _(Decks::Era.behind("dm", "arcv")).must_equal 4
  end
end
