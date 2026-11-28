module Decks
  # Receita (GXP-154), como no Link Evolution e no jogo de referência: o deck de um personagem
  # vencido vira um deck do jogador, só com as cópias que ele tem. O deck pode ficar
  # incompleto (rascunho); o que falta volta em missing, com os pacotes onde cada carta sai.
  class Recipe
    # A receita não sai; a mensagem vai pronta para a tela.
    class Refused < StandardError; end

    attr_reader :deck, :missing

    def initialize(user, character)
      @user = user
      @character = character
      @deck = user.decks.build
      @missing = []
    end

    # true quando cria o deck; os erros do deck ficam em deck.errors.
    def save
      check!
      cards = Card.where(name: @character.deck.card_names).index_by(&:name)
      owned = @user.collection_cards.where(card_id: cards.values.map(&:id)).pluck(:card_id, :quantity).to_h
      rows = { "main" => @character.deck.main, "extra" => @character.deck.extra }.flat_map do |section, list|
        list.filter_map { |name, copies| row(cards.fetch(name), section, copies, owned) }
      end
      add_packs
      Editor.new(deck).save(name: "#{@character.deck.name} (#{@character.name})".first(40), cards: rows)
    end

    private

    def check!
      raise Refused, "Vença #{@character.name} para usar o deck dele como receita." unless Characters::Progress.new(@user).wins(@character).positive?
      raise Refused, "Você chegou ao limite de #{Deck::LIMIT_PER_USER} decks." if @user.decks.count >= Deck::LIMIT_PER_USER
    end

    # A linha do deck com as cópias que o jogador tem (nil sem nenhuma); o resto vai para a
    # lista do que falta.
    def row(card, section, copies, owned)
      have = [ owned.fetch(card.id, 0), copies ].min
      @missing << { card_id: card.id, quantity: copies - have } if have < copies
      { card_id: card.id, section:, quantity: have, destiny: false } if have.positive?
    end

    # Os pacotes de cada carta que falta, na ordem da loja.
    def add_packs
      packs = PackCard.joins(:pack).where(card_id: @missing.pluck(:card_id)).order("packs.position")
                      .pluck(:card_id, "packs.id", "packs.name").group_by(&:first)
      @missing.each { |item| item[:packs] = packs.fetch(item[:card_id], []).map { |_, id, name| { id:, name: } } }
    end
  end
end
