require "test_helper"

class Api::Characters::RecipesControllerTest < ActionDispatch::IntegrationTest
  include CharacterCards

  let(:jaden) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }

  def log_in = post api_session_path, params: { email: jaden.email, password: "duelista123" }, as: :json
  def error = response.parsed_body.dig("error", "message")

  before { load_character_cards("chumley") }

  it "pede login" do
    get api_recipe_path("chumley")
    assert_response :unauthorized
    post api_recipe_path("chumley"), as: :json
    assert_response :unauthorized
  end

  it "a lista de receitas pede login e só traz quem a pessoa já venceu, com o que ela tem de cada deck (GXP-354)" do
    get recipes_api_characters_path
    assert_response :unauthorized

    log_in
    get recipes_api_characters_path
    assert_equal [], response.parsed_body["data"]

    jaden.character_wins.create!(character: "chumley", wins: 1)
    get recipes_api_characters_path
    assert_response :ok
    assert_equal [ { "id" => "chumley", "cards" => 45, "owned" => 0 } ], response.parsed_body["data"]
  end

  it "antes de vencer, nem a conferência nem a receita: o deck do personagem não vira spoiler" do
    log_in

    get api_recipe_path("chumley")
    assert_equal [ 422, "Vença Chumley para usar o deck dele como receita." ], [ response.status, error ]
    post api_recipe_path("chumley"), as: :json
    assert_equal [ 422, 0 ], [ response.status, jaden.decks.count ]
    get api_recipe_path("quem")
    assert_response :not_found
  end

  it "a conferência diz o que falta sem criar nada; a receita cria o deck com o que a pessoa tem (GXP-154, GXP-234)" do
    jaden.character_wins.create!(character: "chumley", wins: 1)
    jaden.collection_cards.create!(card: Card.find_by!(name: "Big Koala"), quantity: 5, obtained_at: Time.current)
    log_in

    get api_recipe_path("chumley")
    assert_response :ok
    preview = response.parsed_body["data"]
    assert_equal [ 45, 3, 42, 0 ], [ preview["cards"], preview["owned"], preview["missing"].sum { |item| item["quantity"] }, jaden.decks.count ]

    post api_recipe_path("chumley"), as: :json
    assert_response :created
    data = response.parsed_body["data"]
    assert_equal [ jaden.decks.sole.id, "Show de Oz (Chumley)", preview["missing"] ], data.values_at("deck_id", "name", "missing")
  end
end
