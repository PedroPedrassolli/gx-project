require "test_helper"

class Api::BaseControllerTest < ActionDispatch::IntegrationTest
  it "erro de validação que escapa volta 422 no formato da API, com os campos" do
    user = User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "18+")
    post api_session_path, params: { email: user.email, password: "duelista123" }, as: :json
    invalid = User.new.tap { |record| record.errors.add(:nickname, "já está em uso") }
    Accounts::Avatars.any_instance.stubs(:choose!).raises(ActiveRecord::RecordInvalid.new(invalid))

    patch avatar_api_me_path, params: { avatar: "red" }, as: :json

    assert_response :unprocessable_content
    assert_equal({ "status" => 422, "message" => "Confira os campos.", "fields" => { "nickname" => [ "já está em uso" ] } },
                 response.parsed_body["error"])
  end

  it "pedido que muda algo vindo de outro site é recusado; do próprio site ou sem Origin, passa" do
    post api_session_path, params: { email: "x@example.com", password: "errada123" }, headers: { "Origin" => "https://outro.example" }, as: :json
    assert_equal [ 403, "Pedido de outro site." ], [ response.status, response.parsed_body.dig("error", "message") ]
    post api_session_path, params: { email: "x@example.com", password: "errada123" }, headers: { "Origin" => "null" }, as: :json
    assert_response :forbidden
    post api_session_path, params: { email: "x@example.com", password: "errada123" }, headers: { "Origin" => "http://[" }, as: :json
    assert_response :forbidden

    [ "https://gx-project-two.vercel.app", "http://www.example.com", nil ].each do |origin|
      post api_session_path, params: { email: "x@example.com", password: "errada123" }, headers: { "Origin" => origin }.compact, as: :json
      assert_response :unauthorized
    end
    get api_session_path, headers: { "Origin" => "https://outro.example" }
    assert_response :success
  end

  it "toda resposta da API sai com os cabeçalhos de segurança, como as páginas" do
    get api_session_path

    assert_equal [ "default-src 'none'; frame-ancestors 'none'", "same-origin", "DENY", "nosniff" ],
                 response.headers.values_at("Content-Security-Policy", "Cross-Origin-Opener-Policy", "X-Frame-Options", "X-Content-Type-Options")
    assert_includes response.headers["Permissions-Policy"], "camera=()"
  end
end
