module Admin
  module Roles
    REASON = "Pelo workflow do banco de produção.".freeze
    NAMES = { "admin" => "admin", "player" => "jogador" }.freeze

    def self.change(nickname, role)
      user = User.find_by!("lower(nickname) = ?", nickname.to_s.strip.downcase)
      User.transaction do
        user.update!(role:)
        AdminAction.create!(user:, kind: role == "admin" ? "promote" : "demote", reason: REASON)
      end
      "#{user.nickname} agora é #{NAMES.fetch(role)}."
    end
  end
end
