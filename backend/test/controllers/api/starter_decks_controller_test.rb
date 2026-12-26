require "test_helper"

class Api::StarterDecksControllerTest < ActionDispatch::IntegrationTest
  include PoolCards
  include EraStarterCards

  def account(name, **options) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **options)

  let(:yusei) { account("Yusei") }

  before { load_era_starter_cards }

  def log_in(user = yusei) = post(api_session_path, params: { email: user.email, password: "duelista123" }, as: :json)
  def receive(era = "5ds") = post(api_starter_decks_path, params: { era: }, as: :json)
  def deck_id = response.parsed_body.dig("data", "deck_id")

  def starters
    get api_characters_path
    response.parsed_body.dig("data", "starters")
  end

  it "pede login" do
    receive

    assert_response :unauthorized
  end

  it "entrega o deck da época num toque, e o segundo toque devolve o mesmo" do
    log_in
    receive

    assert_response :success
    assert_equal [ "Sucata e Sincro", yusei.decks.sole.id ], [ yusei.decks.sole.name, deck_id ]
    assert_no_difference(-> { yusei.collection_cards.sum(:quantity) }) { receive }
    assert_equal yusei.decks.sole.id, deck_id
  end

  it "a mesma conta recebe os cinco, e a lista dos personagens mostra o que falta" do
    log_in
    assert_equal [ %w[dm gx 5ds zexal arcv], [ false ] ], [ starters.pluck("era"), starters.pluck("received").uniq ]

    receive("gx")
    assert_equal %w[dm 5ds zexal arcv], starters.reject { |starter| starter["received"] }.pluck("era")
    %w[dm 5ds zexal arcv].each { |era| receive(era) }
    assert_equal [ [ true ], 5 ], [ starters.pluck("received").uniq, yusei.decks.count ]
  end

  it "recusa época que não existe, pedido sem época e conta com os decks cheios" do
    log_in
    receive("vrains")
    assert_response :not_found
    post api_starter_decks_path, as: :json
    assert_response :bad_request

    yusei.decks.insert_all!(Array.new(Deck::LIMIT_PER_USER) { |index| { name: "Deck #{index}" } })
    receive
    assert_response :unprocessable_content
    assert_equal "Você chegou ao limite de 50 decks: apague um para receber este.", response.parsed_body.dig("error", "message")
  end
end
