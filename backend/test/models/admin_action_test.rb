require "test_helper"

class AdminActionTest < ActiveSupport::TestCase
  let(:admin) { User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin") }

  it "precisa de um tipo conhecido e de motivo, e depois de gravada não muda nem sai" do
    assert_not AdminAction.new(admin:, kind: "voar", reason: "x").valid?
    assert_not AdminAction.new(admin:, kind: "ban", reason: " ").valid?
    action = AdminAction.create!(admin:, kind: "ban", reason: "Spam no chat")

    assert_raises(ActiveRecord::ReadOnlyRecord) { action.update!(reason: "outro") }
    assert_raises(ActiveRecord::ReadOnlyRecord) { action.destroy! }
  end

  it "a ação fica quando a conta do admin ou do jogador é apagada" do
    target = User.create!(email: "chazz@example.com", password: "duelista123", nickname: "Chazz", age_group: "18+")
    action = AdminAction.create!(admin:, user: target, kind: "ban", reason: "Spam no chat")
    [ admin, target ].each(&:destroy!)

    assert_equal [ nil, nil, "Spam no chat" ], action.reload.values_at(:admin_id, :user_id, :reason)
  end
end
