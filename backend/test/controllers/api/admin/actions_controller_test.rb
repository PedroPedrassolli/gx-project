require "test_helper"

class Api::Admin::ActionsControllerTest < ActionDispatch::IntegrationTest
  def player(name, **options) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **options)

  def session_for(user)
    open_session.tap { |session| session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json }
  end

  let(:admin) { player("Crowler", role: "admin") }
  let(:jaden) { player("Jaden") }

  def data(session) = session.response.parsed_body["data"]

  it "lista as ações, as mais novas primeiro, com quem fez, em quem, o motivo e o antes e o depois" do
    other = player("Sheppard", role: "admin")
    first = AdminAction.create!(admin:, user: jaden, kind: "ban", reason: "Spam", after: { "ban_reason" => "Spam" }, created_at: 3.days.ago)
    AdminAction.create!(admin: other, user: jaden, kind: "unban", reason: "Engano", created_at: 1.day.ago)
    AdminAction.create!(kind: "promote", user: other, reason: "Pelo workflow do banco de produção.")
    session = session_for(admin)
    session.get api_admin_actions_path, as: :json

    assert_equal %w[promote unban ban], data(session).pluck("kind")
    assert_equal [ "Crowler", "Jaden", "Spam", { "ban_reason" => "Spam" } ], data(session).last.values_at("admin", "user", "reason", "after")
    assert_nil data(session).first["admin"]

    session.get api_admin_actions_path(kind: "ban", user_id: jaden.id, admin_id: admin.id), as: :json
    assert_equal [ first.id ], data(session).pluck("id")
    session.get api_admin_actions_path(from: 2.days.ago.to_date.iso8601, to: Date.current.iso8601), as: :json
    assert_equal %w[promote unban], data(session).pluck("kind")
    session.get api_admin_actions_path(from: "ontem"), as: :json
    assert_equal 3, data(session).size
  end

  it "com 50 ações ou menos, não há página seguinte" do
    50.times { AdminAction.create!(admin:, user: jaden, kind: "unban", reason: "Teste") }
    session = session_for(admin)
    session.get api_admin_actions_path, as: :json

    assert_equal [ 50, nil ], [ data(session).size, session.response.parsed_body.dig("meta", "next") ]
  end

  it "vem de 50 em 50, com o cursor da página seguinte" do
    actions = Array.new(51) { AdminAction.create!(admin:, user: jaden, kind: "unban", reason: "Teste") }
    session = session_for(admin)
    session.get api_admin_actions_path, as: :json

    cursor = session.response.parsed_body.dig("meta", "next")
    assert_equal [ 50, actions.second.id ], [ data(session).size, cursor ]
    session.get api_admin_actions_path(before: cursor), as: :json
    assert_equal [ [ actions.first.id ], nil ], [ data(session).pluck("id"), session.response.parsed_body.dig("meta", "next") ]
  end
end
