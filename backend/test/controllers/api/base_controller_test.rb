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
end
