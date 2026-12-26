require "test_helper"

class Characters::ChallengeTest < ActiveSupport::TestCase
  include StarterDeckCards
  include CharacterCards

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:deck) do
    load_starter_deck_cards
    Decks::EraStarter.give_first(user)
    user.decks.sole
  end
  let(:chumley) { Characters::Roster.find("chumley") }

  def challenge(character = chumley, with: deck, replace: false) = Characters::Challenge.new(user, character, with, replace:).call

  it "começa o duelo sem sala, sem relógio e sem banlist, com o deck do personagem no lugar do computador" do
    load_character_cards("chumley")
    match = challenge
    player = match.players.find_by!(user:)
    bot = match.bot

    assert_equal [ nil, nil, nil, false, true ], [ match.room, match.decision_seconds, match.duel_minutes, match.banlist, match.destiny_draw ]
    assert_equal [ "chumley", nil, 45 ], [ bot.character, bot.user_id, bot.deck["main"].size + bot.deck["extra"].size ]
    assert_equal player.team, match.prompt_team
    assert_equal Card.where(name: "Master of Oz").pick(:engine_code), bot.deck["extra"].first
  end

  it "tira do banco os replays vencidos e as salas paradas, como o duelo de sala" do
    load_character_cards("chumley")
    old = Match.create!(banlist: false, destiny_draw: true, seed: [ 1, 2, 3, 4 ], started_at: 40.days.ago, status: "finished", finished_at: 31.days.ago)
    idle = Room.create!(owner: user, code: "ABC234").tap { |room| room.update_columns(updated_at: 2.days.ago) }
    challenge

    assert_equal [ false, false ], [ Match.exists?(old.id), Room.exists?(idle.id) ]
  end

  it "recusa o personagem ainda bloqueado" do
    error = assert_raises(Characters::Challenge::Refused) { challenge(Characters::Roster.find("syrus")) }

    assert_equal "Vença Chumley para liberar Syrus.", error.message
  end

  it "recusa quem já está num duelo ou numa sala" do
    load_character_cards("chumley")
    challenge

    assert_raises(Characters::Challenge::Refused) { challenge }
    Match.update_all(status: "finished")
    room = Room.create!(owner: user, code: "ABC234")
    room.players.create!(user:, seat: 0)
    assert_equal "Você já está na sala ABC234.", assert_raises(Rooms::Departure::Taken) { challenge }.message
    assert_equal [ true, 1 ], [ Room.exists?(room.id), Match.count ]
    assert challenge(replace: true)
    assert_not Room.exists?(room.id)
  end

  it "aceita o deck com carta proibida, porque contra personagem não vale banlist" do
    load_character_cards("chumley")
    forbidden = deck.deck_cards.where(section: "main").first.card
    Banlist.find_or_create_by!(name: Catalog::Importer::DEFAULT_BANLIST).entries.create!(card: forbidden, status: "forbidden")

    assert Decks::Validator.for(deck, banlist: true).errors.any?
    assert_equal "dueling", challenge.status
  end

  it "recusa o deck que não vale, mesmo sem banlist" do
    deck.deck_cards.where(section: "main").limit(10).destroy_all

    assert_match "Esse deck não vale: O Main Deck precisa ter de 40 a 60 cartas", assert_raises(Characters::Challenge::Refused) { challenge }.message
  end
end
