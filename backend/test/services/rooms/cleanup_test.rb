require "test_helper"

class Rooms::CleanupTest < ActiveSupport::TestCase
  let(:owner) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }

  def room(updated_at, status: "waiting") = Room.create!(owner:, code: Room.new_code, status:).tap { |room| room.update_columns(updated_at:) }

  it "apaga as salas paradas há mais de 24 horas, com as vagas, de 20 em 20" do
    idle = Array.new(21) { room(25.hours.ago) }
    idle.first.players.create!(user: owner, seat: 0)
    idle.first.update_columns(updated_at: 25.hours.ago)
    kept = [ room(23.hours.ago), room(3.days.ago, status: "dueling") ]

    assert_equal [ 20, 1 ], [ Rooms::Cleanup.call, Rooms::Cleanup.call ]
    assert_equal kept.map(&:id).sort, Room.pluck(:id).sort
    assert_equal 0, RoomPlayer.count
  end
end
