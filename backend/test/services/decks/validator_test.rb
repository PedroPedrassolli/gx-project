require "test_helper"

class Decks::ValidatorTest < ActiveSupport::TestCase
  let(:cards) do
    monsters = (1..21).to_h { |id| [ id, Card.new(id:, name: "Monstro #{id}", monster_types: [ "Normal" ]) ] }
    fusions = (102..105).to_h { |id| [ id, Card.new(id:, name: "Fusão #{id}", monster_types: %w[Fusion]) ] }
    monsters.merge(fusions, 100 => Card.new(id: 100, name: "Herói de Fusão", monster_types: %w[Fusion Effect]),
                            101 => Card.new(id: 101, name: "Guerreiro Sincro", monster_types: %w[Synchro]),
                            106 => Card.new(id: 106, name: "Utopia", monster_types: %w[Xyz Effect]))
  end
  let(:collection) { cards.keys.index_with(3) }

  def entry(card_id, section, quantity, destiny: false) = Decks::Entry.new(card_id:, section:, quantity:, destiny:)

  def main_deck(copies: 2, ids: 1..20) = ids.map { |id| entry(id, "main", copies) }

  def errors(entries, banlist: {}, collection: self.collection, max_era: nil)
    Decks::Validator.new(entries:, cards:, banlist:, collection:, max_era:).errors
  end

  it "aceita um Main de 40 cartas, sem Extra" do
    _(errors(main_deck)).must_be_empty
    _(Decks::Validator.new(entries: main_deck, cards:, banlist: {}, collection:)).must_be :valid?
  end

  it "pede de 40 a 60 cartas no Main" do
    _(errors(main_deck(ids: 1..19) + [ entry(20, "main", 1) ])).must_equal [ "O Main Deck precisa ter de 40 a 60 cartas (tem 39)." ]
    _(errors(main_deck(copies: 3) + [ entry(21, "main", 1) ])).must_equal [ "O Main Deck precisa ter de 40 a 60 cartas (tem 61)." ]
    _(errors(main_deck(copies: 3))).must_be_empty
  end

  it "aceita até 15 cartas no Extra" do
    extra = [ 100, 101, 102, 103, 104 ].map { |id| entry(id, "extra", 3) }

    _(errors(main_deck + extra)).must_be_empty
    _(errors(main_deck + extra + [ entry(105, "extra", 1) ])).must_equal [ "O Extra Deck pode ter até 15 cartas (tem 16)." ]
  end

  it "limita a 3 cópias da mesma carta, mesmo para quem tem mais" do
    collection = self.collection.merge(1 => 4)

    _(errors(main_deck + [ entry(1, "main", 2) ], collection:)).must_equal [ "Monstro 1: no máximo 3 cópias somando Main e Extra (tem 4)." ]
  end

  it "segue a banlist, somando as seções" do
    banlist = { 1 => "forbidden", 2 => "limited", 3 => "semi_limited", 4 => "semi_limited", 21 => "limited" }
    deck = main_deck + [ entry(4, "main", 1), entry(21, "main", 1) ]

    _(errors(deck, banlist:)).must_equal [ "Monstro 1 está proibida.", "Monstro 2 é limitada: no máximo 1 cópia (tem 2).",
                                          "Monstro 4 é semi-limitada: no máximo 2 cópias (tem 3)." ]
  end

  it "na sala sem banlist, a carta proibida passa" do
    user = User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "18+")
    card = Card.create!(engine_code: 1, name: "Monstro Proibido", card_type: "Monster", monster_types: [ "Normal" ], source_revision: 1)
    Banlist.find_or_create_by!(name: Catalog::Importer::DEFAULT_BANLIST).entries.create!(card:, status: "forbidden")
    user.collection_cards.create!(card:, quantity: 1, obtained_at: Time.current)
    rows = [ entry(card.id, "main", 1) ]

    assert_includes Decks::Validator.build(user, rows).errors, "Monstro Proibido está proibida."
    assert_not_includes Decks::Validator.build(user, rows, banlist: false).errors, "Monstro Proibido está proibida."
  end

  it "com limite de época, vale a carta mais nova do deck, no Main ou no Extra; sem limite, vale tudo" do
    cards[1].era = "5ds"
    cards[100].era = "arcv"
    deck = main_deck
    with_extra = deck + [ entry(100, "extra", 1) ]

    _(errors(with_extra)).must_be_empty
    _(errors(with_extra, max_era: "arcv")).must_be_empty
    _(errors(deck, max_era: "5ds")).must_be_empty
    _(errors(deck, max_era: "gx")).must_equal [ "O deck tem carta do 5D's, e a sala só aceita até o GX." ]
    _(errors(with_extra, max_era: "zexal")).must_equal [ "O deck tem carta do Arc-V, e a sala só aceita até o ZEXAL." ]
  end

  it "deck vazio passa pelo limite de época e só ouve que faltam cartas" do
    _(errors([], max_era: "gx")).must_equal [ "O Main Deck precisa ter de 40 a 60 cartas (tem 0)." ]
  end

  it "só aceita as cartas que o jogador tem, somando as seções" do
    collection = self.collection.merge(1 => 2, 2 => 0)
    deck = main_deck + [ entry(1, "main", 1) ]

    _(errors(deck, collection:)).must_equal [ "Monstro 1: você tem 2 e o deck usa 3.", "Monstro 2: você tem 0 e o deck usa 2." ]
  end

  it "põe Fusão, Sincro e Xyz só no Extra, e nada mais no Extra" do
    deck = main_deck(ids: 1..19) + [ entry(100, "main", 2), entry(20, "extra", 2), entry(101, "extra", 1), entry(106, "main", 1) ]

    _(errors(deck)).must_equal [ "Herói de Fusão vai no Extra Deck, e não no Main.",
                                 "Monstro 20 vai no Main Deck, e não no Extra.",
                                 "Utopia vai no Extra Deck, e não no Main." ]
  end

  it "aceita Destiny em quantas cartas do Main quiser, mas só no Main" do
    deck = main_deck(ids: 1..17) + [ 18, 19, 20 ].map { |id| entry(id, "main", 2, destiny: true) }

    _(errors(deck)).must_be_empty
    _(errors(deck + [ entry(100, "extra", 1, destiny: true) ])).must_equal [ "Herói de Fusão só pode ser Destiny no Main Deck." ]
  end

  it "avisa da carta que não está no pool" do
    _(errors(main_deck + [ entry(999, "main", 1) ])).must_equal [ "A carta 999 não está no pool." ]
  end
end

class Decks::ValidatorManyDecksTest < ActiveSupport::TestCase
  describe "vários decks de uma vez" do
    include StarterDeckCards

    it "valida a lista de decks com 3 consultas no total, cada deck com os próprios erros" do
      load_starter_deck_cards
      user = User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "13-17")
      Decks::EraStarter.give_first(user)
      draft = user.decks.create!(name: "Rascunho")
      draft.deck_cards.create!(card: Card.first, section: "main", quantity: 1)
      decks = user.decks.includes(:deck_cards).order(:id).to_a
      Current.reset

      validators = assert_queries_count(3) { Decks::Validator.for_decks(user, decks) }

      _(validators.keys).must_equal decks.map(&:id)
      _(validators.values.map(&:valid?)).must_equal [ true, false ]
      _(validators[draft.id].errors).must_equal Decks::Validator.for(draft).errors
    end
  end
end
