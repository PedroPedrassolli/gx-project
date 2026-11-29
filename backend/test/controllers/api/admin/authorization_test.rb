require "test_helper"

class Api::Admin::AuthorizationTest < ActionDispatch::IntegrationTest
  def player(name, **options) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **options)

  def session_for(user)
    open_session.tap { |session| session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json }
  end

  ROUTES = [
    [ :get, "/api/admin/users" ], [ :get, "/api/admin/users/%<id>s" ], [ :post, "/api/admin/users/%<id>s/ban" ],
    [ :post, "/api/admin/users/%<id>s/unban" ], [ :post, "/api/admin/users/%<id>s/dp" ], [ :post, "/api/admin/matches/0/finish" ],
    [ :get, "/api/admin/actions" ], [ :post, "/api/admin/confirmation" ], [ :get, "/api/admin/settings" ],
    [ :put, "/api/admin/settings/shop" ], [ :delete, "/api/admin/settings/shop" ], [ :get, "/api/admin/bug_reports" ],
    [ :get, "/api/admin/bug_reports/0" ], [ :patch, "/api/admin/bug_reports/0" ]
  ].freeze

  it "toda rota de admin pede login (401) e o papel de admin (403); o admin passa" do
    jaden = player("Jaden")
    visitor = open_session
    as_player = session_for(jaden)
    as_admin = session_for(player("Crowler", role: "admin"))

    ROUTES.each do |verb, path|
      url = format(path, id: jaden.id)
      [ visitor, as_player, as_admin ].each { |session| session.public_send(verb, url, as: :json) }

      assert_equal [ 401, 403 ], [ visitor.response.status, as_player.response.status ], url
      assert_not_includes [ 401, 403 ], as_admin.response.status, url
    end
  end

  it "a conta banida com a sessão de antes não passa de lugar nenhum" do
    admin = player("Crowler", role: "admin")
    session = session_for(admin)
    admin.update_columns(banned_at: Time.current, ban_reason: "Teste")
    session.get api_admin_users_path, as: :json

    assert_equal 401, session.response.status
  end
end
