require "test_helper"

class Decks::SnapshotTest < ActiveSupport::TestCase
  include StarterDeckCards

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "13-17") }

  before { load_starter_deck_cards }

  it "a foto do deck para o duelo leva o nome, o verso e as 40 cartas do Main (GXP-284)" do
    Decks::EraStarter.give_first(user)
    deck = user.decks.sole
    deck.update!(sleeve: "azul")

    snapshot = Decks::Snapshot.of(deck)
    _(snapshot.values_at(:name, :sleeve)).must_equal [ "Mago e Cavaleiro", "azul" ]
    _(snapshot[:main].size).must_equal 40
    _(snapshot[:destiny].size).must_equal 3
  end
end
