require "test_helper"

class Economy::MissionsTest < ActiveSupport::TestCase
  SUNDAY = Time.zone.local(2026, 11, 15, 12)
  PRIZES = [ "Toon Kingdom", "Gemini Summoner", "Illusion Gate", "Sabatiel - The Philosopher's Stone", "Raigeki", "Pot of Greed", "Monster Reborn" ].freeze

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }
  let(:missions) { Economy::Missions.new(user) }

  before do
    Card.insert_all!(PRIZES.each_with_index.map { |name, code| { engine_code: code + 1, name:, card_type: "Spell", monster_types: [], source_revision: 1 } })
  end

  def played(result = :win, at: Time.current)
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: at - 10.minutes, finished_at: at,
                          status: "finished", winner_team: result == :loss ? 1 : 0)
    match.players.create!(user:, team: 0, seat: 0, deck: {}, mission_win: result == :win)
    PlayerRecord.count_mission!(user, result: result == :loss ? :loss : :win, counts: result == :win)
    match
  end

  def award(count = 1, **options) = Array.new(count) { Economy::Missions.new(user).award(played(**options)) }.last
  def state(id) = Economy::Missions.new(user).progress.find { |mission| mission[:id] == id }

  it "o arquivo de missões só fala de cartas e pacotes que existem no jogo" do
    cards = YAML.safe_load_file(Rails.root.join("db/seeds/jogo/cartas.yml")).pluck("nome")
    packs = %w[pacotes.yml novos_pacotes.yml].flat_map { |file| YAML.safe_load_file(Rails.root.join("db/seeds/jogo", file)).pluck("nome") }
    all = Economy::Missions.all

    assert_empty all.flat_map { |mission| [ *mission.dig("premio", "carta_da_vez"), *mission.dig("premio", "carta_sorteada_entre") ] } - cards
    assert_empty all.flat_map { |mission| mission["libera_pacotes"].to_a } - packs
    assert_equal "Torneio Slifer Vermelho", Economy::Missions.name_of("torneio_slifer_red")
  end

  it "torneio: com 10 vitórias libera os pacotes, uma vez só" do
    travel_to(Time.zone.local(2026, 11, 18, 12)) do
      assert_empty award(9, at: 2.days.ago)
      assert_equal({ progress: 9, target: 10, done: false, goal: "Vencer 10 duelos", reward: "Libera Teste de Sorte e Poder dos Heróis na loja" },
                   state("torneio_slifer_red").slice(:progress, :target, :done, :goal, :reward))

      assert_includes award(at: 2.days.ago), { name: "Torneio Slifer Vermelho", card: nil, packs: [ "Teste de Sorte", "Poder dos Heróis" ] }
      assert_empty award(at: 2.days.ago)
      assert_equal [ 10, true, false ], state("torneio_slifer_red").values_at(:progress, :done, :repeats)
      assert_equal [ 11, 30 ], state("torneio_ra_yellow").values_at(:progress, :target)
    end
  end

  it "campeonato de domingo: 5 vitórias no mesmo domingo; as de outro dia não contam" do
    travel_to(SUNDAY - 1.day) do
      award(5)
      assert_equal 0, state("campeonato_de_domingo")[:progress]
    end
    travel_to(SUNDAY) do
      assert_equal 0, state("campeonato_de_domingo")[:progress]
      assert_empty award(4).pluck(:name) & [ "Campeonato de domingo" ]
      assert_includes award.pluck(:name), "Campeonato de domingo"
    end
  end

  it "carta da semana: 5 vitórias na semana dão a carta da vez, uma por semana, na ordem" do
    travel_to(SUNDAY - 3.days) do
      award(4)
      assert_equal({ name: "Carta da semana", card: "Toon Kingdom", packs: [] }, award.find { |mission| mission[:name] == "Carta da semana" })
      assert_empty award
      assert_equal [ 5, true, true ], state("carta_da_semana").values_at(:progress, :done, :repeats)
    end
    travel_to(SUNDAY + 3.days) do
      assert_equal [ 0, false ], state("carta_da_semana").values_at(:progress, :done)
      assert_equal "Gemini Summoner", award(5).find { |mission| mission[:name] == "Carta da semana" }[:card]
    end
    assert_equal [ 1, 1 ], user.collection_cards.joins(:card).where(cards: { name: [ "Toon Kingdom", "Gemini Summoner" ] }).pluck(:quantity)
  end

  it "visitante do abismo: cada 10 vitórias seguidas dão uma carta sorteada; a derrota zera" do
    travel_to(Time.zone.local(2026, 11, 2, 12)) { award(9) }
    travel_to(Time.zone.local(2026, 11, 3, 12)) do
      played(:loss)
      award(4)
      played(:uncounted)
      assert_equal [ 4, 10 ], state("visitante_do_abismo").values_at(:progress, :target)
    end
    travel_to(Time.zone.local(2026, 11, 4, 12)) do
      assert_empty award(5).pluck(:name) & [ "Visitante do abismo" ]
      prize = award.find { |mission| mission[:name] == "Visitante do abismo" }

      assert_includes PRIZES.last(5), prize[:card]
      assert_equal 0, state("visitante_do_abismo")[:progress]
      assert_match(/\ADá uma carta sorteada entre Illusion Gate, .* e Monster Reborn\z/, state("visitante_do_abismo")[:reward])
    end
  end

  it "torneio continua contando as vitórias depois que os duelos saem do banco" do
    travel_to(Time.zone.local(2026, 11, 2, 12)) { award(9) }
    travel_to(Time.zone.local(2026, 11, 12, 12)) do
      Matches::Cleanup.call

      assert_equal 0, Match.count
      assert_equal [ 9, false ], state("torneio_slifer_red").values_at(:progress, :done)
      assert_includes award.pluck(:name), "Torneio Slifer Vermelho"
    end
  end

  it "missão concluída mostra a barra cheia, mesmo quando a contagem de agora é menor" do
    travel_to(SUNDAY) { award(5) }
    travel_to(SUNDAY + 1.day) do
      assert_equal [ 5, 5, true ], state("campeonato_de_domingo").values_at(:progress, :target, :done)
    end
    PlayerRecord.find_by!(user:).update!(mission_wins: 3)
    MissionCompletion.create!(user:, mission: "torneio_obelisk_blue", period: Economy::Missions::ONCE)

    assert_equal [ 60, 60, true ], state("torneio_obelisk_blue").values_at(:progress, :target, :done)
  end

  describe "Fora de época" do
    let(:new_card) { Card.create!(engine_code: 90, name: "Stardust Dragon", source_revision: 1, era: "5ds") }
    let(:other_card) { Card.create!(engine_code: 91, name: "Junk Warrior", source_revision: 1, era: "5ds") }

    before do
      pack = Pack.create!(name: "Sucata", position: 101, price: 250, cards_per_pack: 5, era: "5ds")
      [ new_card, other_card ].each { |card| pack.pack_cards.create!(card:, rarity: "ultra_rare") }
    end

    def beat(character, codes: [ 1 ], turn: 6)
      match = played
      match.update!(turn:)
      match.players.create!(team: 1, seat: 1, deck: {}, character:)
      match.players.first.update!(deck: { main: codes })
      Economy::Missions.new(user).award(match.reload)
    end

    it "3 vitórias com deck velho contra o 5D's dão uma Ultra rara que o jogador ainda não tem, uma vez só" do
      CollectionCard.add!(user, { new_card.id => 1 })
      2.times { beat("trudge") }
      beat("trudge", codes: [ 1, 90 ])
      beat("yugi")

      assert_equal({ progress: 2, target: 3, done: false, goal: "Vencer 3 duelistas do 5D's com um deck só com cartas de DM e GX",
                     reward: "Dá uma Ultra rara do 5D's", eras: true },
                   state("antes_da_estrada").slice(:progress, :target, :done, :goal, :reward, :eras))
      assert_includes beat("leo"), { name: "Antes da estrada", card: "Junk Warrior", packs: [] }
      assert_empty beat("leo").pluck(:name) & [ "Antes da estrada" ]
      assert_equal [ 3, true ], state("antes_da_estrada").values_at(:progress, :done)
    end

    it "quem já tem todas ganha uma repetida; a de qualquer época diz isso; e a Varrida libera o pacote" do
      CollectionCard.add!(user, { new_card.id => 1, other_card.id => 1 })
      3.times { beat("trudge") }
      Card.create!(engine_code: 92, name: "Odd-Eyes", source_revision: 1, era: "arcv")

      assert_equal [ 1, 2 ], user.collection_cards.where(card: [ new_card, other_card ]).pluck(:quantity).sort
      assert_equal "Dá uma Super rara das épocas novas", state("de_ponta_a_ponta")[:reward]
      assert_empty beat("yugi", codes: [ 92 ], turn: 6).pluck(:name) & [ "Varrida" ]
      assert_includes beat("yugi", codes: [ 92 ], turn: 5), { name: "Varrida", card: nil, packs: [ "Lendas de Volta" ] }
    end

    it "a de qualquer época sorteia entre as Super raras de todas as épocas novas" do
      codes = Card::ERAS.each_with_index.map { |era, index| Card.create!(engine_code: 95 + index, name: "Carta #{era}", source_revision: 1, era:).engine_code }
      prize = Card.create!(engine_code: 100, name: "Utopia", source_revision: 1, era: "zexal")
      new_card.pack_cards.sole.pack.pack_cards.create!(card: prize, rarity: "super_rare")

      assert_empty beat("yugi", codes: codes * 4).pluck(:name) & [ "De ponta a ponta" ]
      assert_includes beat("yugi", codes: codes * 5), { name: "De ponta a ponta", card: "Utopia", packs: [] }
    end
  end
end
