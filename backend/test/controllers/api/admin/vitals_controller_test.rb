require "test_helper"

class Api::Admin::VitalsControllerTest < ActionDispatch::IntegrationTest
  def player(name, **options) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **options)

  def session_for(user)
    open_session.tap { |session| session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json }
  end

  def vital(route, device = "mobile", age: 1.day, **metrics) = WebVital.create!(route:, device:, created_at: age.ago, **metrics)

  let(:admin) { session_for(player("Crowler", role: "admin")) }

  def summary(**params)
    admin.get api_admin_vitals_path(params)
    admin.response.parsed_body
  end

  it "só admin vê" do
    session = session_for(player("Jaden"))
    session.get api_admin_vitals_path, as: :json
    assert_equal 403, session.response.status

    get api_admin_vitals_path, as: :json
    assert_equal 401, response.status
  end

  it "mostra o percentil 75 de cada medida por tela, com quantas medidas, nos últimos 7 dias" do
    [ 1000, 2000, 3000, 4000 ].each { |lcp| vital("/cartas", lcp:, cls: lcp / 10_000.0) }
    vital("/cartas", inp: 80)
    vital("/loja", "desktop", ttfb: 300)
    vital("/cartas", lcp: 9000, age: 8.days)

    body = summary
    cards, shop = body["data"]

    assert_equal({ "days" => 7, "device" => nil }, body["meta"])
    assert_equal [ "/cartas", 5 ], cards.values_at("route", "visits")
    assert_equal({ "p75" => 3250, "count" => 4 }, cards["metrics"]["lcp"])
    assert_equal({ "p75" => 0.325, "count" => 4 }, cards["metrics"]["cls"])
    assert_equal({ "p75" => 80, "count" => 1 }, cards["metrics"]["inp"])
    assert_equal({ "p75" => nil, "count" => 0 }, cards["metrics"]["ttfb"])
    assert_equal [ "/loja", 1, 300 ], [ shop["route"], shop["visits"], shop["metrics"]["ttfb"]["p75"] ]
  end

  it "vale 28 dias e filtra por aparelho; período ou aparelho fora da lista ficam no padrão" do
    vital("/cartas", lcp: 1000)
    vital("/cartas", lcp: 9000, age: 20.days)
    vital("/cartas", "desktop", lcp: 500)

    assert_equal [ 2, 7000 ], summary(days: 28, device: "mobile")["data"].sole.then { |row| [ row["visits"], row["metrics"]["lcp"]["p75"] ] }
    assert_equal({ "days" => 7, "device" => nil }, summary(days: 30, device: "tv")["meta"])
    assert_equal 2, summary(days: "7")["data"].sole["visits"]
  end
end
