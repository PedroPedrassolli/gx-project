require "test_helper"

class Decks::ReadyDecksTest < ActiveSupport::TestCase
  let(:ready) { Decks::ReadyDecks.new([ %w[Avian Burstinatrix Polymerization], %w[Avian Burstinatrix], %w[Polymerization Sangan], %w[Sangan] ]) }

  it "diz em quantos decks a carta aparece" do
    assert_equal [ 0.5, 0 ], [ ready.share("Avian"), ready.share("Kuriboh") ]
  end

  it "junta os decks dos personagens com os que a Konami vendeu" do
    assert_operator Decks::ReadyDecks.official.size, :>, 80
    assert_operator Decks::ReadyDecks.all.share("Polymerization"), :>, 0.1
    assert_operator Decks::ReadyDecks.all.share("Junk Synchron"), :>, 0
  end
end
