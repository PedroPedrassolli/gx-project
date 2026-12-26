require "test_helper"

class Api::Admin::BugReportsControllerTest < ActionDispatch::IntegrationTest
  let(:admin) { User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin") }
  let(:jaden) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:card) { Card.create!(engine_code: 89631139, name: "Blue-Eyes White Dragon", source_revision: 1) }

  def session_for(user)
    open_session.tap { |session| session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json }
  end

  def data(session) = session.response.parsed_body["data"]

  it "lista os mais novos primeiro, com filtros, a contagem por estado e a próxima página" do
    old = travel_to(Time.zone.local(2026, 11, 20, 12)) { BugReport.create!(reason: "card_text", card:, user: jaden, note: "Tradução", context: { "route" => "/cartas" }) }
    seen = BugReport.create!(reason: "screen", state: "seen")
    fresh = BugReport.create!(reason: "card_rules", card:)
    session = session_for(admin)

    session.get api_admin_bug_reports_path, as: :json
    assert_equal [ fresh.id, seen.id, old.id ], data(session).pluck("id")
    assert_equal({ "new" => 2, "seen" => 1, "resolved" => 0, "discarded" => 0 }, session.response.parsed_body.dig("meta", "counts"))
    assert_equal({ "id" => old.id, "state" => "new", "reason" => "card_text", "note" => "Tradução", "route" => "/cartas",
                   "card" => { "id" => card.id, "name" => "Blue-Eyes White Dragon" }, "user" => { "id" => jaden.id, "nickname" => "Jaden" },
                   "created_at" => old.created_at.as_json }, data(session).last)

    { { state: "seen" } => [ seen.id ], { reason: "card_rules" } => [ fresh.id ], { card_id: card.id } => [ fresh.id, old.id ],
      { to: "2026-11-21" } => [ old.id ], { from: "2026-11-21", state: "new" } => [ fresh.id ], { from: "ontem" } => [ fresh.id, seen.id, old.id ],
      { before: seen.id } => [ old.id ] }.each do |filters, ids|
      session.get api_admin_bug_reports_path(filters), as: :json
      assert_equal ids, data(session).pluck("id"), filters.inspect
    end
  end

  it "pagina de 50 em 50" do
    51.times { BugReport.create!(reason: "screen") }
    session = session_for(admin)
    session.get api_admin_bug_reports_path, as: :json

    assert_equal 50, data(session).size
    assert_equal data(session).last["id"], session.response.parsed_body.dig("meta", "next")
    session.get api_admin_bug_reports_path(before: session.response.parsed_body.dig("meta", "next")), as: :json
    assert_equal [ 1, nil ], [ data(session).size, session.response.parsed_body.dig("meta", "next") ]
  end

  it "mostra tudo de um report, com o lado de quem mandou na partida e o histórico" do
    match = Match.create!(banlist: false, destiny_draw: false, seed: [ 1 ], started_at: Time.current)
    match.players.create!(user: jaden, team: 1, seat: 0, deck: {})
    report = BugReport.create!(reason: "duel", user: jaden, card:, note: "<b>oi</b>", context: { "duel" => { "match_id" => match.id } },
                               user_agent: "Firefox/140", request_id: "req-1")
    session = session_for(admin)
    session.patch api_admin_bug_report_path(report), params: { state: "seen" }, as: :json
    session.get api_admin_bug_report_path(report), as: :json

    detail = data(session)
    assert_equal [ "seen", "<b>oi</b>", "", "Firefox/140", "req-1", { "duel" => { "match_id" => match.id } } ],
                 detail.values_at("state", "note", "admin_note", "user_agent", "request_id", "context")
    assert_equal [ { "id" => match.id, "team" => 1 }, { "id" => card.id, "name" => "Blue-Eyes White Dragon" }, { "id" => jaden.id, "nickname" => "Jaden" } ],
                 detail.values_at("match", "card", "user")
    assert_equal [ [ "Crowler", { "state" => "new" }, { "state" => "seen" } ] ], detail["history"].map { |row| row.values_at("admin", "before", "after") }
  end

  it "muda o estado e a nota interna com auditoria, e recusa estado fora da lista" do
    report = BugReport.create!(reason: "screen", user: jaden)
    session = session_for(admin)

    session.patch api_admin_bug_report_path(report), params: { state: "resolved", admin_note: "Corrigido no #300" }, as: :json
    assert_equal [ 200, "resolved", "Corrigido no #300" ], [ session.response.status, *data(session).values_at("state", "admin_note") ]
    action = AdminAction.sole
    assert_equal [ "bug_report", "Report nº #{report.id}", admin.id, nil, report.id ], action.values_at(:kind, :reason, :admin_id, :user_id, :bug_report_id)
    assert_equal [ { "state" => "new", "admin_note" => "" }, { "state" => "resolved", "admin_note" => "Corrigido no #300" } ], action.values_at(:before, :after)
    assert report.reload.closed_at

    session.patch api_admin_bug_report_path(report), params: { state: "resolved" }, as: :json
    assert_equal [ 200, 1 ], [ session.response.status, AdminAction.count ]

    session.patch api_admin_bug_report_path(report), params: { state: "fechado" }, as: :json
    assert_equal [ 422, { "state" => [ "não está na lista" ] } ], [ session.response.status, session.response.parsed_body.dig("error", "fields") ]
    assert_equal [ "resolved", 1 ], [ report.reload.state, AdminAction.count ]

    session.patch api_admin_bug_report_path(report), params: { admin_note: "a" * 2_001 }, as: :json
    assert_equal [ 422, { "admin_note" => [ "é longo demais (máximo de 2000 caracteres)" ] } ],
                 [ session.response.status, session.response.parsed_body.dig("error", "fields") ]
  end

  it "o report de quem apagou a conta some junto, e o histórico fica" do
    report = BugReport.create!(reason: "screen", user: jaden)
    session_for(admin).patch api_admin_bug_report_path(report), params: { state: "seen" }, as: :json
    jaden.destroy!

    assert_equal [ 0, nil ], [ BugReport.count, AdminAction.sole.bug_report_id ]
  end
end
