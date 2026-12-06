require "test_helper"

class Api::MatchesListTest < ActionDispatch::IntegrationTest
  include CharacterCards

  let(:jaden) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:syrus) { User.create!(email: "syrus@example.com", password: "duelista123", nickname: "Syrus", age_group: "18+") }

  def log_in(user = jaden) = post(api_session_path, params: { email: user.email, password: "duelista123" }, as: :json)

  def data = response.parsed_body["data"]

  def finished(winner:, reason: "duel", character: nil, against: syrus, status: "finished", minutes: 12)
    match = Match.create!(banlist: false, destiny_draw: false, seed: [ 1 ], started_at: minutes.minutes.ago, status:,
                          winner_team: winner, finish_reason: reason, win_reason: (1 if reason == "duel"),
                          finished_at: (Time.current if status == "finished"))
    match.players.create!(team: 0, seat: 0, user: jaden, deck: { "name" => "Herói" }, rewards: { "total" => 45 })
    match.players.create!(team: 1, seat: 1, deck: {}, **(character ? { character: } : { user: against }))
    match
  end

  it "pede login" do
    get api_matches_path, as: :json

    assert_equal 401, response.status
  end

  it "lista só os duelos acabados da conta, do mais novo para o mais velho, com o que a tela mostra" do
    load_character_cards("chumley")
    oz = Card.find_by!(name: "Master of Oz")
    lost = finished(winner: 1, reason: "surrender")
    won = finished(winner: 0, character: "chumley", minutes: 30)
    draw = finished(winner: nil, reason: "time_limit")
    finished(winner: nil, reason: nil, status: "dueling")
    other = Match.create!(banlist: false, destiny_draw: false, seed: [ 1 ], started_at: 1.hour.ago, status: "finished", finished_at: Time.current)
    other.players.create!(team: 0, seat: 0, user: syrus, deck: {})
    log_in
    get api_matches_path, as: :json

    assert_equal [ draw.id, won.id, lost.id ], data.pluck("id")
    assert_equal({ "id" => won.id, "result" => "win", "finish_reason" => "duel", "win_reason" => 1, "seconds" => 1800, "deck" => "Herói",
                   "dp" => 45, "team" => 0, "finished_at" => won.finished_at.as_json,
                   "opponent" => { "nickname" => "Chumley", "character" => "chumley", "image" => oz.image_code } }, data.second)
    assert_equal [ "loss", "surrender", { "nickname" => "Syrus" } ], data.third.values_at("result", "finish_reason", "opponent")
    syrus.update!(avatar: "red")
    get api_matches_path, as: :json
    assert_equal({ "nickname" => "Syrus", "avatar" => { "key" => "red" } }, data.third["opponent"])
    assert_equal [ "draw", "time_limit" ], data.first.values_at("result", "finish_reason")
    assert_equal({ "next" => nil, "keep_days" => 7 }, response.parsed_body["meta"])
  end

  it "filtra contra jogadores ou contra personagens" do
    against_player = finished(winner: 0)
    against_character = finished(winner: 0, character: "chumley")
    log_in

    get api_matches_path(against: "character"), as: :json
    assert_equal [ against_character.id ], data.pluck("id")
    get api_matches_path(against: "player"), as: :json
    assert_equal [ against_player.id ], data.pluck("id")
    get api_matches_path(against: "outro"), as: :json
    assert_equal 2, data.size
  end

  it "pagina de 20 em 20, e quem apagou a conta vira \"Duelista\"" do
    21.times { finished(winner: 0) }
    syrus.destroy!
    log_in

    get api_matches_path, as: :json
    assert_equal [ 20, { "nickname" => "Duelista" } ], [ data.size, data.first["opponent"] ]
    get api_matches_path(before: response.parsed_body.dig("meta", "next")), as: :json
    assert_equal [ 1, nil ], [ data.size, response.parsed_body.dig("meta", "next") ]
  end
end
