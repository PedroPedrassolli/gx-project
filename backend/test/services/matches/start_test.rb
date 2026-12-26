require "test_helper"

class Matches::StartTest < ActiveSupport::TestCase
  include StarterDeckCards

  def player(name) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+")

  let(:jaden) { player("Jaden") }
  let(:syrus) { player("Syrus") }
  let(:room) { Room.create!(owner: jaden, code: "ABC234", destiny_draw: false) }

  before do
    load_starter_deck_cards
    [ jaden, syrus ].each_with_index do |user, seat|
      Decks::EraStarter.give_first(user)
      room.players.create!(user:, seat:, deck: user.decks.sole, ready: true)
    end
  end

  it "com todos prontos, cria a partida com os decks embaralhados e põe a sala em duelo" do
    match = Matches::Start.new(room).call

    assert_equal [ "dueling", "dueling", false, 4 ], [ room.reload.status, match.status, match.destiny_draw, match.seed.size ]
    assert_equal [ [ 0, 1 ], [ jaden.id, syrus.id ] ], [ match.players.map(&:team), match.players.map(&:user_id).sort ]
    rows, extra = jaden.decks.sole.deck_cards.includes(:card).sort_by(&:id).partition { |row| row.section == "main" }
    deck = match.players.find_by!(user: jaden).deck
    assert_equal rows.flat_map { |row| [ row.card.engine_code ] * row.quantity }.sort, deck["main"].sort
    assert_equal [ extra.map { |row| row.card.engine_code }, rows.select(&:destiny).map { |row| row.card.engine_code } ], deck.values_at("extra", "destiny")
    assert_equal [ true, true ], [ jaden, syrus ].map { |user| user.decks.sole.last_used_at&.between?(match.started_at - 1.minute, Time.current) }
  end

  it "a partida leva os tempos da sala; sem limite, fica sem prazo, sem banco e sem fim" do
    room.update!(decision_seconds: nil, duel_minutes: nil)
    match = Matches::Start.new(room).call

    assert_equal [ nil, nil, 0, nil, nil ], [ match.decision_seconds, match.duel_minutes, match.turn_time_left, match.deadline_at, match.ends_at ]
  end

  it "deck mexido depois do pronto não entra no duelo: o dono dele deixa de estar pronto" do
    syrus.decks.sole.deck_cards.where(section: "main").destroy_all

    assert_nil Matches::Start.new(room).call
    assert_equal [ "waiting", 0, [ true, false ] ], [ room.reload.status, Match.count, room.players.reload.map(&:ready) ]
  end

  it "deck que ganhou uma carta acima do limite de época depois do pronto não entra no duelo, nem na revanche" do
    room.update!(max_era: "zexal")
    match = Matches::Start.new(room).call
    Matches::Game.new(match).surrender!(0)
    room.reload.players.each { |player| player.update!(ready: true) }

    card = Card.create!(engine_code: 990_001, name: "Odd-Eyes", card_type: "Monster", monster_types: [ "Normal" ], source_revision: 1, era: "arcv")
    syrus.collection_cards.create!(card:, quantity: 3, obtained_at: Time.current)
    syrus.decks.sole.deck_cards.where(section: "main").first.update!(card:)

    assert_equal [ [], [ "O deck tem carta do Arc-V, e a sala só aceita até o ZEXAL." ] ], [ jaden, syrus ].map { |user| room.deck_errors(user.decks.sole) }
    assert_nil Matches::Start.new(room).call
    assert_equal [ "waiting", 1, [ true, false ] ], [ room.reload.status, Match.count, room.players.reload.map(&:ready) ]
    room.update!(max_era: nil)
    assert_empty room.deck_errors(syrus.decks.sole)
  end

  it "sem todos prontos, não começa" do
    room.players.last.update!(ready: false)

    assert_nil Matches::Start.new(room).call
    assert_equal [ "waiting", 0 ], [ room.reload.status, Match.count ]
  end
end
