module Economy
  # Os bônus de DP do fim do duelo (escopo 3.5, Anexo A; ADR 0005): recebe o que se sabe do
  # duelo e devolve as linhas (chave, texto e DP). Não lê banco nem relógio. Valores do jogo de
  # referência, pela Yugipedia (página de bônus e desafios).
  #
  # stats: result (:win, :loss ou :draw), turns, level e opponent_level (1 a 99), challenges
  # (desafios já concluídos), engine_win (o duelo acabou na engine, não por desistência ou
  # tempo), win_reason (o da engine), lp e deck (do jogador, no fim), opponent_turn (acabou no
  # turno do oponente), duel (as contas do time, de Duel::Stats#team), summoned, used e
  # finisher (os nomes das cartas invocadas, usadas e a do golpe final) e character (contra o
  # computador: o nome do personagem e o bônus da vitória).
  #
  # Ficam de fora: Tag (o projeto não terá dupla), Match (melhor de 3, mais tarde), "nenhuma
  # zona de monstro livre" e "carta-chave do oponente" (a fonte não diz como o jogo decide) e o
  # "New Bonus" (sem condição na fonte).
  #
  # Os dois prêmios do começo são do GX Project, não do jogo de referência: o Pedro pediu em
  # 20/11/2026 um DP bem mais fácil, também para quem perde (antes, a derrota pagava uns 20 a
  # 30 DP, menos que o pacote mais barato).
  class BonusCalculator
    DUEL_PRIZE = 300
    WIN_PRIZE = 200
    # Os motivos de vitória da engine (ygopro-core e constant.lua dos scripts).
    LP_ZERO = 1
    DECK_OUT = 2
    SPECIAL_WINS = { 0x10 => [ "exodia", "Vitória com Exodia", 50 ], 0x11 => [ "final_countdown", "Vitória com Contagem Final", 50 ],
                     0x15 => [ "destiny_board", "Vitória com o Quadro do Destino", 100 ], 0x16 => [ "last_turn", "Vitória com Último Turno", 50 ] }.freeze
    # Bônus 58 a 71 (invocou a carta) e 72 a 82 (usou a carta), pelo nome no catálogo.
    SUMMONED = { "Perfectly Ultimate Great Moth" => 30, "Wall Shadow" => 10, "Gate Guardian" => 30, "Blue-Eyes Ultimate Dragon" => 20,
                 "Metalzoa" => 10, "Red-Eyes Black Metal Dragon" => 10, "Valkyrion the Magna Warrior" => 30, "Dark Sage" => 30,
                 "XYZ-Dragon Cannon" => 20, "Exodia Necross" => 30, "Ojama King" => 20, "Mokey Mokey King" => 10,
                 "The Wicked Dreadroot" => 20, "Chimeratech Overdragon" => 30 }.freeze
    USED = { "Mega Ton Magical Cannon" => 10, "Yu-Jo Friendship" => 5, "Dark Scorpion Combination" => 10, "Ojama Delta Hurricane!!" => 10,
             "Blasting the Ruins" => 5, "The Law of the Normal" => 10, "Inferno Tempest" => 5, "Fuh-Rin-Ka-Zan" => 5,
             "Elemental Burst" => 20, "Dark Scorpion Retreat" => 30, "Illusion Gate" => 10 }.freeze
    SKULL_SERVANT = "Skull Servant"
    CARD_NAMES = [ *SUMMONED.keys, *USED.keys, SKULL_SERVANT ].freeze
    # "10 ou mais": 4 DP por carta (bônus 40 a 45).
    TEN_OR_MORE = { "battle_destroyed" => "cartas destruídas em batalha", "effect_destroyed" => "cartas destruídas por efeito",
                    "banished" => "cartas do oponente removidas do jogo", "hand_discards" => "cartas descartadas da mão do oponente",
                    "deck_discards" => "cartas descartadas do deck do oponente", "returned" => "cartas devolvidas para a mão" }.freeze

    def self.lines(stats) = new(stats).lines

    def initialize(stats)
      @stats = stats
      @duel = stats.fetch(:duel, {})
      @lines = []
    end

    def lines
      basics
      victory if won?
      feats
      cards
      return @lines unless won?

      card_use
      win_forms if stats[:engine_win]
      @lines
    end

    private

    attr_reader :stats, :duel

    def won? = stats[:result] == :win

    def count(name) = duel.fetch(name, 0)

    def add(key, label, dp)
      @lines << { key:, label:, dp: } if dp.positive?
    end

    # Os prêmios do GX Project e os bônus 02 a 11: o que todo duelo paga.
    def basics
      add("prize", "Prêmio do duelo", DUEL_PRIZE)
      add("win_prize", "Prêmio da vitória", WIN_PRIZE) if won?
      add("level", "Nível #{stats[:level]}", 2 * stats[:level])
      add("challenges", "Desafios concluídos (#{stats[:challenges]})", 2 * stats[:challenges].to_i)
      result_and_turns
    end

    def result_and_turns
      add("loss", "Derrota", 10) if stats[:result] == :loss
      add("draw", "Empate", 50) if stats[:result] == :draw
      add("turns", "#{stats[:turns]} turnos", (won? ? 2 : 1) * stats[:turns])
    end

    # Contra o computador (ADR 0013): sem "vitória em rede"; no lugar do Duelista, o bônus do
    # personagem, que cresce com a ordem da lista.
    def victory
      character = stats[:character]
      return add("character", "Vitória contra #{character[:name]}", character[:bonus]) if character

      add("network_win", "Vitória em rede", 50)
      # Duelista: 90 por faixa de nível do oponente (1 a 10, uma a cada 10 níveis).
      add("duelist", "Oponente de nível #{stats[:opponent_level]}", 90 * (((stats[:opponent_level] - 1) / 10) + 1))
    end

    # Bônus 32 a 36 e 40 a 50: os feitos do duelo, ganhando ou não.
    def feats
      records
      TEN_OR_MORE.each { |name, label| add(name, "#{count(name)} #{label}", 4 * count(name)) if count(name) >= 10 }
      add("luck", "#{count('coin_streak')} acertos seguidos na moeda", 2 * count("coin_streak")) if count("coin_streak") >= 2
      counters = count("spell_counters_added")
      add("spell_counters", "#{counters} marcadores de magia", 4 * counters) if counters >= 5
      add("unions", "União (#{count('unions')})", 6 * count("unions"))
      add("same_card", "3 cartas iguais no campo", 5) if duel["same_three"]
      add("full_field", "Todas as zonas de monstro ocupadas", 10) if duel["full_field"]
    end

    def records
      add("chain", "Corrente de #{count('max_chain')} elos", 2 * count("max_chain")) if count("max_chain") >= 3
      add("max_atk", "Monstro com #{count('max_atk')} de ATK", count("max_atk") / 500) if count("max_atk") >= 3_000
      attack = count("max_attack_damage")
      add("max_damage", "Ataque de #{attack} de dano", attack / 250) if attack >= 3_000
      add("reflected", "#{count('max_reflected')} de dano refletido", count("max_reflected") / 100)
    end

    # Bônus 58 a 82: invocou ou usou certas cartas.
    def cards
      stats[:summoned].to_a.each { |name| add("summoned", "Invocou #{name}", SUMMONED.fetch(name, 0)) }
      stats[:used].to_a.each { |name| add("used", "Usou #{name}", USED.fetch(name, 0)) }
    end

    # Bônus 24 a 31: o uso de cartas no duelo que o jogador venceu.
    def card_use
      { "spells" => [ "magias", "magia" ], "traps" => [ "armadilhas", "armadilha" ] }.each do |name, (plural, singular)|
        add(name, "#{count(name)} #{plural} ativadas", 2 * count(name)) if count(name) >= 10
        add("no_#{name}", "Vitória sem ativar #{singular}", 15) if count(name).zero?
      end
      add("fusion", "Invocações-Fusão (#{count('fusion_summons')})", 4 * count("fusion_summons"))
      add("ritual", "Invocações-Ritual (#{count('ritual_summons')})", 4 * count("ritual_summons"))
      add("tribute", "Invocações-Tributo (#{count('tribute_summons')})", 4 * count("tribute_summons"))
      add("no_special", "Vitória sem Invocação-Especial", 10) if count("special_summons").zero?
    end

    # Bônus 12 a 23, 35, 37 a 39 e 53 a 57: as formas de vencer. Só contam na vitória da
    # engine: desistência e tempo não valem.
    def win_forms
      lp_and_deck
      add("no_cards", "Oponente sem cartas para comprar", 20) if stats[:win_reason] == DECK_OUT
      add("quick", "Vitória em até 5 turnos", 10) if stats[:turns] <= 5
      add("opponent_turn", "Vitória no turno do oponente", 20) if stats[:opponent_turn]
      add("reversal", "Virada: começou o turno final com menos PV", 20) if duel["reversal"]
      add("no_damage", "Vitória sem sofrer dano", 10) if count("damage_taken").zero?
      deficit = count("max_lp_deficit")
      add("lp_deficit", "Venceu depois de ficar #{deficit} PV atrás", deficit / 250) if deficit >= 5_000
      finish
    end

    def finish
      add("exact", "Dano exato para zerar o PV", 10) if duel["exact_finish"] && stats[:win_reason] == LP_ZERO
      add("battle_only", "Vitória sem causar dano de efeito", 10) if count("effect_damage").zero?
      add("effect_only", "Vitória sem causar dano de batalha", 30) if count("battle_damage").zero?
      add("skull_servant", "Golpe final de #{SKULL_SERVANT}", 1) if stats[:finisher] == SKULL_SERVANT
      key, label, dp = SPECIAL_WINS[stats[:win_reason]]
      add(key, label, dp) if key
    end

    def lp_and_deck
      lp = stats[:lp]
      deck = stats[:deck]
      add("low_lp", "Vitória com menos de 1.000 PV", 20) if lp < 1_000
      add("very_low_lp", "Vitória com menos de 100 PV", 100) if lp < 100
      add("high_lp", "Vitória com mais de 20.000 PV", 100) if lp > 20_000
      add("konami", "Vitória com 5.730 PV", 573) if lp == 5_730
      add("low_deck", "Vitória com menos de 10 cartas no deck", 20) if deck < 10
      add("empty_deck", "Vitória com o deck vazio", 100) if deck.zero?
    end
  end
end
