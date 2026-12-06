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
      raise Unavailable, "Este pacote ainda não está liberado para você." unless Availability.for(@user).call(@pack.availability)[:available]

      Economy::Ledger.post!(@user, -@pack.price * @count, reason: "pack", key: "compra:#{@key}", ref: @pack)
      seed = SecureRandom.random_number(2**62)
      rng = Random.new(seed)
      by_rarity = @pack.pack_cards.pluck(:rarity, :card_id).group_by(&:first).transform_values { |rows| rows.map(&:last) }
      owned = @user.collection_cards.where(card_id: by_rarity.values.flatten).pluck(:card_id).to_set
      drawn = Array.new(@count) { Draw.call(by_rarity, @pack.cards_per_pack, rng, owned:) }
      mark_new(drawn)
      CollectionCard.add!(@user, drawn.flatten.pluck(:id).tally)
      drawn.each_with_index.map do |cards, position|
        @user.pack_openings.create!(pack: @pack, purchase_key: @key, position:, seed:, cards:)
      end
    end

    def mark_new(drawn)
      seen = @user.collection_cards.where(card_id: drawn.flatten.pluck(:id)).pluck(:card_id).to_set
      drawn.flatten.each { |card| card[:new] = seen.add?(card[:id]).present? }
    end
  end
end
