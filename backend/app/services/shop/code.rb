module Shop
  module Code
    FILE = Rails.root.join("db/seeds/codigos.yml")
    PAID_BEFORE = { dp: 0, cards: [] }.freeze

    module_function

    def all = @all ||= YAML.safe_load_file(FILE)
    def normalize(code) = code.to_s.gsub(/\s+/, "")
    def unlock_key(id) = all.find { |code| code["id"] == id }&.then { |code| normalize(code["codigo"]) }

    def redeem(user, typed)
      code = all.find { |each| normalize(each["codigo"]) == normalize(typed) }
      return unless code

      CodeUnlock.transaction do
        first = user.code_unlocks.create_or_find_by!(code: normalize(code["codigo"])).previously_new_record?
        { packs: Pack.opened_with(code["libera_pacotes"].to_a, user), again: !first, **(first ? prize(user, code) : PAID_BEFORE) }
      end
    end

    def prize(user, code)
      dp = code.dig("premio", "dp").to_i
      Economy::Ledger.post!(user, dp, reason: "secret_code", key: "codigo:#{code['id']}") if dp.positive?
      cards = Card.where(name: code.dig("premio", "cartas").to_a).order(:id).to_a
      CollectionCard.add!(user, cards.to_h { |card| [ card.id, 1 ] }) if cards.any?
      { dp:, cards: cards.map(&:summary) }
    end
  end
end
