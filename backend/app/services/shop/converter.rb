module Shop
  class Converter
    class Invalid < StandardError; end
    RANGE = 10..99
    FIRST_GROUP = Card::ERA_GROUPS.keys.first

    def self.stock(user)
      owned = user.collection_cards.pluck(:card_id, :quantity)
      kept = Hash.new(1)
      DeckCard.joins(:deck).where(decks: { user_id: user.id }).group(:deck_id, :card_id).sum(:quantity)
              .each { |(_deck, card_id), quantity| kept[card_id] = [ kept[card_id], quantity ].max }
      owned.filter_map { |card_id, quantity| { card_id:, quantity: quantity - kept[card_id], kept: kept[card_id] } if quantity > kept[card_id] }
    end

    def self.prizes(amount, era) = ConverterGroup.find_by!(amount:).cards.where(era: Card::ERA_GROUPS.fetch(era)).order(:id).ids

    def self.spare(user) = stock(user).to_h { |card| card.values_at(:card_id, :quantity) }

    def initialize(user, cards, key:, era: FIRST_GROUP)
      @user = user
      @cards = cards
      @key = key
      @era = era
    end

    def call
      User.transaction do
        @user.lock!
        done = @user.card_conversions.find_by(key: @key)
        raise Invalid, "Esta chave já foi usada em outra conversão." if done && done.spent != @cards.transform_keys(&:to_s)

        done || convert
      end
    end

    private

    def convert
      amount = @cards.values.sum
      raise Invalid, "Escolha de #{RANGE.min} a #{RANGE.max} cartas." unless RANGE.cover?(amount)

      spare = self.class.spare(@user)
      unless @cards.all? { |card_id, quantity| quantity.positive? && quantity <= spare.fetch(card_id, 0) }
        raise Invalid, "Só dá para converter as cópias repetidas que nenhum deck usa."
      end

      seed = SecureRandom.random_number(2**62)
      card_id = self.class.prizes(amount, @era).sample(random: Random.new(seed)) || raise(Invalid, "Não há carta dessa época para sair com #{amount}.")
      new_card = !@user.collection_cards.exists?(card_id:)
      @cards.each { |id, quantity| @user.collection_cards.where(card_id: id).update_all([ "quantity = quantity - ?", quantity ]) }
      CollectionCard.add!(@user, { card_id => 1 })
      @user.card_conversions.create!(key: @key, amount:, spent: @cards, seed:, card_id:, new_card:)
    end
  end
end
