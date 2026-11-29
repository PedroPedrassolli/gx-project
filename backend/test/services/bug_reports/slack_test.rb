require "test_helper"
require "net/http"

class BugReports::SlackTest < ActiveSupport::TestCase
  WEBHOOK = "https://hooks.slack.com/services/T000/B000/xyz".freeze

  after { ENV.delete("SLACK_WEBHOOK_URL") }

  let(:report) do
    card = Card.create!(engine_code: 89631139, name: "Blue-Eyes <White> & Dragon", source_revision: 1)
    BugReport.create!(reason: "card_rules", card:, note: "texto do jogador", context: { "route" => "/cartas/<b>" })
  end

  def http_answering(response)
    mock("http").tap { |http| http.expects(:post).with("/services/T000/B000/xyz", anything, "Content-Type" => "application/json").returns(response) }
  end

  it "sem o webhook, não manda nada" do
    Net::HTTP.expects(:start).never

    BugReports::Slack.notify(report)
  end

  it "manda o número, o motivo, a carta, a tela e o link do admin, sem o texto do jogador" do
    ENV["SLACK_WEBHOOK_URL"] = WEBHOOK
    sent = nil
    http = mock("http")
    http.expects(:post).with { |path, body, headers| sent = [ path, JSON.parse(body), headers ] }.returns(Net::HTTPOK.new("1.1", "200", "ok"))
    Net::HTTP.expects(:start).with("hooks.slack.com", 443, has_entries(use_ssl: true, open_timeout: 3, read_timeout: 3)).yields(http)

    BugReports::Slack.notify(report)

    text = sent[1]["text"]
    assert_equal [ "/services/T000/B000/xyz", { "Content-Type" => "application/json" } ], [ sent[0], sent[2] ]
    assert_equal [ "*Report nº #{report.id}*: Carta com efeito ou regra errada", "Carta: Blue-Eyes &lt;White&gt; &amp; Dragon",
                   "Tela: /cartas/&lt;b&gt;", "<https://gx-project-two.vercel.app/admin/reports/#{report.id}|Abrir no admin>" ], text.lines(chomp: true)
    assert_not_includes text, "texto do jogador"
  end

  it "falha do Slack fica no log e não derruba o report" do
    ENV["SLACK_WEBHOOK_URL"] = WEBHOOK
    id = report.id
    Net::HTTP.expects(:start).yields(http_answering(Net::HTTPNotFound.new("1.1", "404", "no_service")))
    Rails.logger.expects(:warn).with("O aviso do report #{id} no Slack voltou 404.")
    BugReports::Slack.notify(report)

    Net::HTTP.expects(:start).raises(Net::OpenTimeout)
    Rails.logger.expects(:warn).with("O aviso do report #{id} no Slack falhou (Net::OpenTimeout).")
    BugReports::Slack.notify(report)
  end

  it "endereço que não é do Slack, ou que nem é endereço, é ignorado" do
    Net::HTTP.expects(:start).never

    [ "https://exemplo.com/hook", "http://hooks.slack.com/services/T000/B000/xyz", "https://hooks.slack.com/a b" ].each do |url|
      ENV["SLACK_WEBHOOK_URL"] = url
      BugReports::Slack.notify(report)
    end
  end
end
