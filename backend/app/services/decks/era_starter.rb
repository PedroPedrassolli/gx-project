module Decks
  class EraStarter
    class Refused < StandardError; end

    FILE = Rails.root.join("db/seeds/jogo/decks_iniciais.yml")

    attr_reader :era, :name, :owner, :mechanic, :steps, :cover, :main, :extra, :destiny

    def self.all = @all ||= YAML.safe_load_file(FILE).map { |data| new(data) }.freeze

    def self.find(era) = all.find { |starter| starter.era == era }

    def self.give_first(user)
      all.first.give_to(user)
      user.collection_cards.update_all(seen_at: Time.current)
    end

    def self.listing(user)
      received = user.starter_deck_receipts.pluck(:era)
      images = Card.where(name: all.flat_map(&:cover)).pluck(:name, :image_code).to_h
      all.map { |starter| starter.summary(images).merge(received: received.include?(starter.era)) }
    end

    def initialize(data)
      @era, @name, @owner, @mechanic, @steps, @cover, @destiny = data.values_at("era", "nome", "dono", "mecanica", "passos", "capa", "destiny")
      @main, @extra = data.values_at("principal", "extra").map { |rows| rows.to_h { |row| row.values_at("nome", "quantidade") } }
    end

    def summary(images) = { era:, name:, owner:, mechanic:, steps:, cover: images.values_at(*cover).compact }

    def give_to(user)
      user.with_lock do
        next user.decks.find_by(name:) if user.starter_deck_receipts.exists?(era:)
        raise Refused, "Você chegou ao limite de #{Deck::LIMIT_PER_USER} decks: apague um para receber este." if user.decks.count >= Deck::LIMIT_PER_USER

        user.starter_deck_receipts.create!(era:)
        CollectionCard.add!(user, entries.to_h { |entry| [ entry.card_id, entry.quantity ] })
        user.decks.create!(name:).tap { |deck| deck.deck_cards.insert_all!(entries.map(&:to_h)) }
      end
    end

    private

    def entries
      ids = Card.where(name: main.keys + extra.keys).pluck(:name, :id).to_h
      { "main" => main, "extra" => extra }.flat_map do |section, cards|
        cards.map { |name, quantity| Entry.new(card_id: ids.fetch(name), section:, quantity:, destiny: destiny.include?(name)) }
      end
    end
  end
end
