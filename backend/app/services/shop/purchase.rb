module Shop
  class Purchase
    COUNTS = [ 1, 10 ].freeze

    class Unavailable < StandardError; end
    def initialize(user, pack, count:, key:)
      @user = user
      @pack = pack
      @count = count
      @key = key
    end

    def call
      User.transaction do
        @user.lock!
        done = @user.pack_openings.where(purchase_key: @key).order(:position).to_a
        if done.empty? then buy
        elsif done.size == @count && done.all? { |opening| opening.pack_id == @pack.id } then done
        else raise Unavailable, "Esta chave já foi usada em outra compra."
        end
      end
    end

    private

    def buy
      raise Unavailable, "Este pacote ainda não está liberado para você." unless Availability.for(@user).of(@pack)[:available]

      Economy::Ledger.post!(@user, -@pack.price * @count, reason: "pack", key: "compra:#{@key}", ref: @pack)
      seed = SecureRandom.random_number(2**62)
      drawn = draw_packs(Random.new(seed))
      mark_new(drawn)
      CollectionCard.add!(@user, drawn.flatten.pluck(:id).tally)
      drawn.each_with_index.map do |cards, position|
        @user.pack_openings.create!(pack: @pack, purchase_key: @key, position:, seed:, cards:)
      end
    end

    def draw_packs(rng)
      by_rarity = @pack.pack_cards.shown_to(@user).pluck(:rarity, :card_id).group_by(&:first).transform_values { |rows| rows.map(&:last) }
      owned = @user.collection_cards.where(card_id: by_rarity.values.flatten).pluck(:card_id).to_set
      streak = Pity.streaks(@user, [ @pack.id ]).fetch(@pack.id, 0)
      Array.new(@count) do
        streak += 1
        cards = Draw.call(by_rarity, @pack.cards_per_pack, rng, owned:, pity: streak)
        streak = 0 if cards.any? { |card| card[:rarity] == Pity::ULTRA }
        cards
      end
    end

    def mark_new(drawn)
      seen = @user.collection_cards.where(card_id: drawn.flatten.pluck(:id)).pluck(:card_id).to_set
      drawn.flatten.each { |card| card[:new] = seen.add?(card[:id]).present? }
    end
  end
end
