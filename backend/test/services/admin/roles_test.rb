require "test_helper"

class Admin::RolesTest < ActiveSupport::TestCase
  let(:jaden) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }

  it "promove e rebaixa pelo apelido, sem diferenciar maiúsculas, e registra a mudança sem um admin por trás" do
    jaden
    assert_equal "Jaden agora é admin.", Admin::Roles.change("jaden", "admin")
    assert_equal "admin", jaden.reload.role
    assert_equal "Jaden agora é jogador.", Admin::Roles.change(" JADEN ", "player")

    assert_equal [ %w[promote demote], [ nil ], [ jaden.id ] ], [ AdminAction.order(:id).pluck(:kind), AdminAction.distinct.pluck(:admin_id), AdminAction.distinct.pluck(:user_id) ]
  end

  it "apelido que não existe avisa e não muda nada" do
    assert_raises(ActiveRecord::RecordNotFound) { Admin::Roles.change("ninguem", "admin") }
    assert_equal 0, AdminAction.count
  end
end
