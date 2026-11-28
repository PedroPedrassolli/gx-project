require "test_helper"

class Rooms::DepartureTest < ActiveSupport::TestCase
  def player(name) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+")

  let(:jaden) { player("Jaden") }
  let(:syrus) { player("Syrus") }
  let(:room) { Room.create!(owner: jaden, code: "ABC234").tap { |room| room.players.create!(user: jaden, seat: 0) } }

  def events(user) = Realtime::Publisher.current.events_for(user.id)

  before { Realtime::Publisher.current.clear }

  it "sem sala, não faz nada" do
    assert_nil Rooms::Departure.of(jaden, replace: false)
  end

  it "numa sala, recusa com o código dela, a menos que o jogador confirme a troca" do
    room
    error = assert_raises(Rooms::Departure::Taken) { Rooms::Departure.of(jaden, replace: false) }

    assert_equal [ "Você já está na sala ABC234.", true ], [ error.message, Room.exists?(room.id) ]
    Rooms::Departure.of(jaden, replace: true)
    assert_equal [ false, nil ], [ Room.exists?(room.id), jaden.room_player ]
  end

  it "o membro que troca de sala sai e o dono recebe a sala sem ele" do
    room.players.create!(user: syrus, seat: 1)
    Rooms::Departure.of(syrus, replace: true)

    assert_equal [ [ jaden.id ], nil ], [ room.players.reload.map(&:user_id), syrus.room_player ]
    assert_equal [ "room.updated", [ "Jaden" ] ], [ events(jaden).last.name, events(jaden).last.data[:players].pluck(:nickname) ]
  end

  it "a sala parada some inteira sem perguntar, mesmo para quem não é o dono" do
    room.players.create!(user: syrus, seat: 1)
    room.update_columns(updated_at: 25.hours.ago)
    Rooms::Departure.of(syrus, replace: false)

    assert_equal [ false, 0 ], [ Room.exists?(room.id), RoomPlayer.count ]
  end

  it "o aviso sai só quando a troca é gravada" do
    room.players.create!(user: syrus, seat: 1)
    ActiveRecord::Base.transaction do
      Rooms::Departure.of(jaden, replace: true)
      assert_empty events(syrus)
      raise ActiveRecord::Rollback
    end

    assert_equal [ true, [] ], [ Room.exists?(room.id), events(syrus) ]
  end
end
