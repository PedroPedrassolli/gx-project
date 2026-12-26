module GameData
  class NewPacks
    FIRST_POSITION = 100
    CARDS_PER_PACK = 5
    PRICES = {
      "gx" => { "basico" => 100 },
      "5ds" => { "basico" => 100, "tema" => 150, "topo" => 250 },
      "zexal" => { "basico" => 125, "tema" => 175, "topo" => 275 },
      "arcv" => { "basico" => 150, "tema" => 200, "missao" => 200, "topo" => 300 }
    }.freeze
    TIERS = %w[basico tema missao topo].freeze
    SHARES = { "ultra_rara" => 0.10, "super_rara" => 0.13, "rara" => 0.18 }.freeze
    PRINTED = { /Ultra|Secret|Ultimate|Gold/ => 3, /Super/ => 2, /\A(Kaiba Corporation |Millennium )?Rare|Rare Parallel Rare/ => 1 }.freeze
    PERCENT = 50
    HEADER = [ "Pacotes com as cartas que entram depois do jogo de referência (ADR 0026).",
               "Os temas de cada um são escritos à mão no temas_dos_pacotes.yml.",
               "raridade: as cartas do pacote em ordem da raridade impressa na primeira coleção japonesa, com as mesmas",
               "partes dos pacotes do jogo: 10% Ultra raras, 13% Super raras, 18% Raras e o resto Comum.",
               "regra: como o pacote abre (os tipos estão no disponibilidade.yml).",
               "Gerado por `bin/rails dados:novos_pacotes`: não edite à mão.",
               "Dados do yaml-yugi, que organiza os da Yugipedia (CC BY-SA). Veja o README desta pasta." ].freeze

    def initialize(source:, cards:, themes:)
      @source = source.index_by { |card| card["password"] }
      @cards = cards
      @themes = themes
    end

    def packs
      @packs ||= Card::ERAS.flat_map { |era| shelf(era) }
    end

    def file = (HEADER.map { |line| "# #{line}" } + packs.map { |pack| block(pack) }).join("\n") + "\n"

    def summary = packs.group_by { |pack| pack[:era] }.transform_values { |list| "#{list.size} pacotes, #{list.sum { |pack| pack[:cards].size }} cartas" }

    private

    def shelf(era)
      list = TIERS.flat_map { |tier| filled.select { |pack| pack[:era] == era && pack[:tier] == tier } }
      basics = list.count { |pack| pack[:tier] == "basico" }
      list.each_with_index.map { |pack, index| pack.merge(rule: rule(pack, list[index - basics])) }
    end

    def rule(pack, previous)
      case pack[:tier]
      when "basico" then { "regra" => "sempre" }
      when "tema" then { "regra" => "porcentagem_de_pacote", "pacote" => previous[:name], "porcentagem" => PERCENT }
      when "missao" then { "regra" => "missao", "missao" => pack[:mission] }
      else { "regra" => "vitoria", "personagem" => pack[:owner] }
      end
    end

    def filled
      @filled ||= begin
        left = @cards.dup
        @themes.flat_map do |theme|
          chosen, left = left.partition { |card| fits?(theme, card) }
          split(theme, chosen)
        end
      end
    end

    def fits?(theme, card)
      return false unless theme.fetch("eras", [ theme["era"] ]).include?(card["era"])
      return theme.fetch("tipo", card["tipo"]) == card["tipo"] if theme["faixa"] == "basico"

      series = series_of(card)
      series.intersect?(theme.fetch("temas", [])) || (series.empty? && theme.fetch("racas", []).include?(card["raca"]))
    end

    def series_of(card) = @source.fetch(card["passcode"])["series"].to_a

    def split(theme, cards)
      parts = theme.fetch("partes", 1)
      in_order = cards.sort_by { |card| @source.fetch(card["passcode"])["konami_id"] }
      in_order.in_groups(parts, false).each_with_index.map do |part, index|
        { name: parts == 1 ? theme["nome"] : "#{theme['nome']} #{index + 1}", era: theme["era"], tier: theme["faixa"], owner: theme["dono"], mission: theme["missao"],
          price: PRICES.fetch(theme["era"]).fetch(theme["faixa"]), cards: with_rarity(part) }
      end
    end

    def with_rarity(cards)
      ranked = cards.sort_by { |card| [ -printed(card).first, -printed(card).max, card["nome"] ] }
      rarities = SHARES.flat_map { |rarity, share| [ rarity ] * (cards.size * share).round }
      ranked.each_with_index.map { |card, index| { name: card["nome"], passcode: card["passcode"], rarity: rarities.fetch(index, "comum") } }
    end

    def printed(card)
      sets = @source.fetch(card["passcode"])["sets"].to_h
      rows = sets["ja"].to_a + sets["en"].to_a
      rows.map { |row| row["rarities"].to_a.map { |rarity| rank(rarity) }.max || 0 }.presence || [ 0 ]
    end

    def rank(rarity) = PRINTED.find { |pattern, _rank| pattern.match?(rarity) }&.last || 0

    def block(pack)
      position = packs.index(pack) + 1
      [ "- nome: #{pack[:name].to_json}", "  ordem: #{FIRST_POSITION + position}", "  era: #{pack[:era].to_json}", "  preco: #{pack[:price]}",
        "  cartas_por_pacote: #{CARDS_PER_PACK}", "  regra: #{inline(pack[:rule])}", "  cartas:",
        *pack[:cards].map { |card| "    - #{inline('nome' => card[:name], 'passcode' => card[:passcode], 'raridade' => card[:rarity])}" } ].join("\n")
    end

    def inline(hash) = "{ #{hash.map { |key, value| "#{key}: #{value.to_json}" }.join(', ')} }"
  end
end
