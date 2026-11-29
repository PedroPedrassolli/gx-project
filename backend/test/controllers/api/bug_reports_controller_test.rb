require "test_helper"

class Api::BugReportsControllerTest < ActionDispatch::IntegrationTest
  let(:jaden) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }

  def log_in(user) = post(api_session_path, params: { email: user.email, password: "duelista123" }, as: :json)

  def send_report(**params) = post(api_bug_reports_path, params: { reason: "screen", **params }, headers: { "User-Agent" => "Firefox/140" }, as: :json)

  def error = [ response.status, response.parsed_body.dig("error", "message"), response.parsed_body.dig("error", "fields") ]

  it "recebe report sem login, com o navegador e o id do pedido, e devolve o número" do
    send_report(note: "<script>alert(1)</script>", context: { route: "/nova-senha?token=abc", senha: "x" })

    report = BugReport.sole
    assert_equal [ 201, { "id" => report.id } ], [ response.status, response.parsed_body["data"] ]
    assert_equal [ nil, "screen", "<script>alert(1)</script>", { "route" => "/nova-senha" }, "Firefox/140", "new" ],
                 report.values_at(:user_id, :reason, :note, :context, :user_agent, :state)
    assert_equal response.headers["X-Request-Id"], report.request_id
  end

  it "com login, liga o jogador, a carta e a partida dele" do
    card = Card.create!(engine_code: 89631139, name: "Blue-Eyes White Dragon", source_revision: 1)
    match = Match.create!(banlist: false, destiny_draw: false, seed: [ 1 ], started_at: Time.current)
    match.players.create!(user: jaden, team: 1, seat: 0, deck: {})
    log_in(jaden)
    send_report(reason: "card_rules", card_id: card.id.to_s, context: { duel: { match_id: match.id, turn: 3 } })

    assert_equal [ 201, jaden.id, card.id, match.id ], [ response.status, *BugReport.sole.values_at(:user_id, :card_id, :match_id) ]
  end

  it "confere os campos" do
    send_report(reason: "other", note: " ")
    assert_equal [ 422, "Confira os campos.", { "note" => [ "conte o que aconteceu" ] } ], error

    send_report(reason: [ "screen" ], card_id: 0, note: "a" * 1_001)
    assert_equal [ 422, "Confira os campos." ], error.first(2)
    assert_equal %w[card note reason], error.last.keys.sort

    send_report(context: { error: { stack: "a" * 16.kilobytes } })
    assert_equal [ 422, { "context" => [ "passou de 16 KB" ] } ], error.values_at(0, 2)
    assert_equal 0, BugReport.count
  end

  it "cada conta manda até 5 por hora" do
    log_in(jaden)
    5.times { send_report }
    send_report
    assert_equal [ 429, "Você mandou 5 reports na última hora. Espere um pouco e tente de novo." ], error.first(2)

    travel 61.minutes do
      send_report
      assert_equal 201, response.status
    end
  end

  it "aproveita o report novo para apagar os fechados há mais de 90 dias e avisa no Slack" do
    old = BugReport.create!(reason: "screen", state: "resolved")
    old.update_columns(closed_at: 91.days.ago)
    BugReports::Slack.expects(:notify).with { |report| report.reason == "error" }

    send_report(reason: "error")
    assert_equal [ 201, false ], [ response.status, BugReport.exists?(old.id) ]
  end
end
