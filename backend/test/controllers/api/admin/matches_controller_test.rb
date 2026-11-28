require "test_helper"

class Api::Admin::MatchesControllerTest < ActionDispatch::IntegrationTest
  def player(name, **options) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **options)

  def session_for(user)
    open_session.tap { |session| session.post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json }
  end

  it "encerra a partida travada com motivo, sem prêmio; a que já acabou volta 422" do
    match = Match.create!(banlist: false, destiny_draw: true, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    match.players.create!(team: 0, seat: 0, user: player("Jaden"), deck: {})
    match.players.create!(team: 1, seat: 1, character: "chumley", deck: {})
    session = session_for(player("Crowler", role: "admin"))
    session.post finish_api_admin_match_path(match), params: { reason: "Travou" }, as: :json

    assert_equal [ 204, "finished", "admin" ], [ session.response.status, *match.reload.values_at(:status, :finish_reason) ]
    session.post finish_api_admin_match_path(match), params: { reason: "Travou" }, as: :json
    assert_equal [ 422, "O duelo já acabou." ], [ session.response.status, session.response.parsed_body.dig("error", "message") ]
  end
end
