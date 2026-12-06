require "test_helper"

class Accounts::AvatarsTest < ActiveSupport::TestCase
  include CharacterCards

  def user(name, avatar = nil) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", avatar:)

  it "acha o avatar de vários jogadores com duas consultas, com a mesma regra do perfil" do
    load_character_cards("chumley")
    oz = Card.find_by!(name: "Master of Oz")
    jaden = user("Jaden", "red")
    syrus = user("Syrus", "character:chumley")
    chazz = user("Chazz", "character:chumley")
    alexis = user("Alexis")
    syrus.character_wins.create!(character: "chumley", wins: 1)
    chazz.character_wins.create!(character: "syrus", wins: 1)

    avatars = assert_queries_count(2) { Accounts::Avatars.for_users([ jaden, syrus, chazz, alexis ]) }

    assert_equal({ jaden.id => { key: "red" }, syrus.id => { key: "character:chumley", image: oz.image_code }, chazz.id => nil, alexis.id => nil },
                 avatars)
    assert_equal({ key: "character:chumley", image: oz.image_code }, Accounts::Avatars.current(syrus))
  end

  it "sem carta de personagem escolhida, não consulta o banco" do
    jaden = user("Jaden", "blue")

    assert_no_queries { assert_equal({ jaden.id => { key: "blue" } }, Accounts::Avatars.for_users([ jaden ])) }
    assert_equal({}, Accounts::Avatars.for_users([]))
  end
end
