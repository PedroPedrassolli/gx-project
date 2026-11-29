module Admin
  class Moderation
    class Refused < StandardError; end

    BAN_FIELDS = %i[banned_at banned_until ban_reason].freeze
    DP_LIMIT = 1_000_000

    def initialize(admin, reason)
      @admin = admin
      @reason = reason.is_a?(String) ? reason.strip : ""
      error = AdminAction.reason_error(@reason)
      raise Refused, error if error
    end

    def ban!(user, until_time)
      raise Refused, "Você não pode banir a si mesmo." if user == @admin
      raise Refused, "Admin não pode ser banido." if user.admin?
      raise Refused, "O prazo precisa ser depois de agora." if until_time&.past?

      change_ban(user, "ban", banned_at: Time.current, banned_until: until_time, ban_reason: @reason) { user.sessions.delete_all }
      end_duel(user)
      leave_room(user)
    end

    def unban!(user)
      change_ban(user, "unban", banned_at: nil, banned_until: nil, ban_reason: nil)
    end

    def adjust_dp!(user, amount)
      raise Refused, "Diga quanto DP muda." if amount.zero?
      raise Refused, "O ajuste vai até #{DP_LIMIT.to_fs(:delimited, delimiter: ".")} DP, para mais ou para menos." if amount.abs > DP_LIMIT

      User.transaction do
        before = Economy::Ledger.balance(user)
        Economy::Ledger.post!(user, amount, reason: "admin", key: "admin:#{SecureRandom.uuid}", note: @reason)
        record!("adjust_dp", user:, before: { dp: before }, after: { dp: before + amount })
      end
    rescue Economy::Ledger::InsufficientBalance
      raise Refused, "O saldo não pode ficar negativo."
    end

    def end_match!(match)
      Match.transaction do
        match.lock!
        Matches::Game.new(match).cancel!
        record!("end_match", match:)
      end
    rescue Matches::Game::NotYourTurn => error
      raise Refused, error.message
    end

    private

    def change_ban(user, kind, **fields)
      User.transaction do
        user.lock!
        before = user.slice(*BAN_FIELDS)
        user.update_columns(**fields, updated_at: Time.current)
        yield if block_given?
        record!(kind, user:, before:, after: user.slice(*BAN_FIELDS))
      end
    end

    def end_duel(user)
      match = Match.current_for(user)
      return unless match

      team = match.players.find { |player| player.user_id == user.id }.team
      Match.transaction do
        match.lock!
        Matches::Game.new(match).surrender!(team) if match.dueling?
      end
    end

    def leave_room(user)
      player = user.reload_room_player
      Rooms::Departure.call(player) if player&.room&.waiting?
    end

    def record!(kind, user: nil, match: nil, before: {}, after: {})
      AdminAction.create!(admin: @admin, user:, match:, kind:, reason: @reason, before:, after:)
    end
  end
end
