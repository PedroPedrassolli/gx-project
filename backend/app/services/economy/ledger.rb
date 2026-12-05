module Economy
  module Ledger
    class InsufficientBalance < StandardError; end
    UNEARNED = %w[level_up admin].freeze

    module_function

    def balance(user) = user.dp_transactions.order(id: :desc).pick(:balance_after) || 0

    def post!(user, amount, reason:, key:, ref: nil, note: nil)
      user.with_lock do
        existing = user.dp_transactions.find_by(key:)
        next existing if existing

        balance_after = balance(user) + amount
        raise InsufficientBalance, "DP insuficiente." if balance_after.negative?

        user.increment!(:dp_earned, amount) if amount.positive? && !UNEARNED.include?(reason)
        user.dp_transactions.create!(amount:, balance_after:, reason:, key:, ref:, note:)
      end
    end
  end
end
