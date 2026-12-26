require "test_helper"

class Api::MeProfileTest < ActionDispatch::IntegrationTest
  include CharacterCards

  let(:jaden) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }

  def log_in(user = jaden) = post(api_session_path, params: { email: user.email, password: "duelista123" }, as: :json)

  def data = response.parsed_body["data"]

  def error = [ response.status, response.parsed_body.dig("error", "message") ]

  it "só quem entrou vê o próprio perfil, o extrato e troca o avatar" do
    get profile_api_me_path, as: :json
    assert_equal 401, response.status
    get dp_api_me_path, as: :json
    assert_equal 401, response.status
    patch avatar_api_me_path, params: { avatar: "red" }, as: :json
    assert_equal 401, response.status
  end

  it "conta nova: tudo zerado, os dormitórios liberados e os personagens bloqueados" do
    log_in
    get profile_api_me_path, as: :json

    assert_equal [ "Jaden", nil, 1, 0, jaden.created_at.as_json ], data.values_at("nickname", "avatar", "level", "dp", "member_since")
    assert_equal({ "earned" => 0, "from" => 0, "to" => 1_200 }, data["next_level"])
    assert_equal({ "player" => { "wins" => 0, "losses" => 0, "draws" => 0 }, "character" => { "wins" => 0, "losses" => 0, "draws" => 0 },
                   "surrenders" => 0, "streak" => 0, "best_streak" => 0 }, data["record"])
    assert_equal [ 0, 82, [] ], data["characters"].values_at("beaten", "total", "cards")
    assert_equal({ "done" => 0, "total" => Economy::Challenges::SHOWN.size }, data["challenges"])
    assert_equal [ 0, 0 ], [ data.dig("collection", "owned"), data["decks"] ]
    assert_equal [ [ "red", "Dormitório vermelho", true ], [ "yellow", "Dormitório amarelo", true ], [ "blue", "Dormitório azul", true ] ],
                 data["avatars"].first(3).map { |avatar| avatar.values_at("key", "label", "unlocked") }
    assert_equal [ "Chumley", false ], data["avatars"].find { |avatar| avatar["key"] == "character:chumley" }.values_at("label", "unlocked")
  end

  it "mostra o histórico de duelos, os personagens vencidos com a carta e o avatar escolhido" do
    load_character_cards("chumley")
    oz = Card.find_by!(name: "Master of Oz")
    jaden.character_wins.create!(character: "chumley", wins: 2)
    PlayerRecord.create!(user: jaden, player_wins: 3, player_losses: 1, character_wins: 2, surrenders: 1, streak: 2, best_streak: 3)
    jaden.update!(avatar: "character:chumley", level: 26, dp_earned: 11_000, level_started_dp: 10_500)
    log_in
    get profile_api_me_path, as: :json

    assert_equal({ "key" => "character:chumley", "image" => oz.image_code }, data["avatar"])
    assert_equal({ "earned" => 11_000, "from" => 10_500, "to" => 11_700 }, data["next_level"])
    assert_equal [ { "wins" => 3, "losses" => 1, "draws" => 0 }, { "wins" => 2, "losses" => 0, "draws" => 0 }, 1, 2, 3 ],
                 data["record"].values_at("player", "character", "surrenders", "streak", "best_streak")
    assert_equal [ 1, [ { "name" => "Master of Oz", "image" => oz.image_code } ] ], data["characters"].values_at("beaten", "cards")
    assert_equal [ true, oz.image_code ], data["avatars"].find { |avatar| avatar["key"] == "character:chumley" }.values_at("unlocked", "image")
  end

  it "o nível máximo não tem próximo" do
    jaden.update!(level: Economy::Level::MAX, dp_earned: 40_000)
    log_in
    get profile_api_me_path, as: :json

    assert_nil data["next_level"]
  end

  it "troca o avatar só para um liberado, e o topo já recebe o novo" do
    log_in
    patch avatar_api_me_path, params: { avatar: "blue" }, as: :json
    assert_equal [ 200, { "key" => "blue" } ], [ response.status, response.parsed_body.dig("user", "avatar") ]
    get api_session_path
    assert_equal({ "key" => "blue" }, response.parsed_body.dig("user", "avatar"))

    patch avatar_api_me_path, params: { avatar: "character:chumley" }, as: :json
    assert_equal [ 422, "Vença Chumley para usar esta carta." ], error
    patch avatar_api_me_path, params: { avatar: "verde" }, as: :json
    assert_equal [ 422, "Escolha um avatar da lista." ], error
    patch avatar_api_me_path, params: { avatar: [ "red" ] }, as: :json
    assert_equal [ 422, "Escolha um avatar da lista." ], error
    assert_equal "blue", jaden.reload.avatar

    jaden.character_wins.create!(character: "chumley", wins: 1)
    patch avatar_api_me_path, params: { avatar: "character:chumley" }, as: :json
    assert_equal [ 200, "character:chumley" ], [ response.status, jaden.reload.avatar ]
  end

  it "avatar de personagem que deixou de existir ou não foi vencido volta para o padrão" do
    jaden.update!(avatar: "character:chumley")
    log_in
    get api_session_path
    assert_nil response.parsed_body.dig("user", "avatar")

    jaden.character_wins.create!(character: "chumley", wins: 1)
    Characters::Roster.stubs(:find).returns(nil)
    get profile_api_me_path, as: :json
    assert_nil data["avatar"]
  end

  it "o extrato vem do mais novo para o mais velho, 20 por vez, só da própria conta" do
    25.times { |index| Economy::Ledger.post!(jaden, 10, reason: "duel", key: "partida:#{index}") }
    Economy::Ledger.post!(jaden, -50, reason: "pack", key: "compra:1")
    other = User.create!(email: "syrus@example.com", password: "duelista123", nickname: "Syrus", age_group: "18+")
    Economy::Ledger.post!(other, 999, reason: "admin", key: "admin:1", note: "Teste")
    log_in

    get dp_api_me_path, as: :json
    assert_equal [ 20, -50, 200, "pack" ], [ data.size, *data.first.values_at("amount", "balance_after", "reason") ]
    get dp_api_me_path(before: response.parsed_body.dig("meta", "next")), as: :json
    assert_equal [ 6, nil ], [ data.size, response.parsed_body.dig("meta", "next") ]
    assert_equal [ 10 ], data.pluck("amount").uniq
  end

  it "a exportação traz o avatar e o histórico de duelos; apagar a conta leva os dois" do
    jaden.update!(avatar: "red")
    PlayerRecord.create!(user: jaden, player_wins: 1, best_streak: 1, streak: 1, mission_wins: 1, mission_streak: 1)
    log_in
    get export_api_me_path

    file = JSON.parse(response.body)
    assert_equal "red", file.dig("account", "avatar")
    assert_equal({ "player_wins" => 1, "player_losses" => 0, "player_draws" => 0, "character_wins" => 0, "character_losses" => 0,
                   "character_draws" => 0, "surrenders" => 0, "streak" => 1, "best_streak" => 1, "mission_wins" => 1, "mission_streak" => 1 },
                 file["duel_record"])

    delete api_me_path, params: { password: "duelista123" }, as: :json
    assert_equal [ 204, 0 ], [ response.status, PlayerRecord.count ]
  end
end
