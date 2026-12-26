require "test_helper"

class Characters::ProgressTest < ActiveSupport::TestCase
  def player(nickname, beaten: [], kept: [])
    user = User.create!(email: "#{nickname.downcase}@example.com", password: "duelista123", nickname:, age_group: "18+")
    beaten.each { |character| user.character_wins.create!(character:, wins: 1) }
    kept.each { |character| user.character_unlocks.create!(character:) }
    user
  end

  def unlocked?(user, id) = Characters::Progress.new(user).unlocked?(Characters::Roster.find(id))

  it "vencer um personagem libera o próximo da trilha dele, e só ele" do
    syrus = player("Syrus", beaten: %w[chumley syrus])

    assert unlocked?(syrus, "hassleberry")
    assert_not unlocked?(syrus, "blair")
    assert_not unlocked?(syrus, "mokuba")
  end

  it "a liberação guardada vale mesmo sem vencer o anterior, e só para aquele personagem" do
    jaden = player("Jaden", beaten: %w[jaden], kept: %w[dark_magician_girl])

    assert unlocked?(jaden, "dark_magician_girl")
    assert_not unlocked?(jaden, "joey")
  end

  it "quem já venceu um personagem pode enfrentá-lo de novo, mesmo com outro antes dele na ordem" do
    veterano = player("Veterano", beaten: %w[blair])

    assert unlocked?(veterano, "blair")
    assert_not unlocked?(veterano, "hassleberry")
  end
end
