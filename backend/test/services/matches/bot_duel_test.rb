require "test_helper"

class Matches::BotDuelTest < ActiveSupport::TestCase
  MAX_RESPONSES = 3000
  PARTS = 8
  SEEDS = Rails.root.join("db/seeds/jogo")
  CARDS = YAML.safe_load_file(SEEDS.join("cartas.yml")).index_by { |card| card["nome"] }
  NEW_CARDS = GameData::Pool.new_cards(SEEDS).to_h { |card| [ card["nome"], card["passcode"] ] }
  EXCEPTIONS = GameData::Pool.exceptions(SEEDS)
  ALL_CARDS = GameData::Pool.new_cards(SEEDS) + CARDS.values.select { |card| GameData::Pool.engine_code(card, EXCEPTIONS) }
  STARTER = YAML.safe_load_file(Decks::StarterDeck::FILE)["principal"].flat_map { |row| [ row["passcode"] ] * (row["copias"] || 1) }

  before { Duel::Engine.any_instance.expects(:record_error).never }

  def character_deck(id, random)
    codes = ->(cards) { cards.flat_map { |name, copies| [ engine_code(name) ] * copies } }
    deck = Characters::Roster.find(id).deck
    { main: codes.call(deck.main).shuffle(random:), extra: codes.call(deck.extra), destiny: [] }
  end

  def engine_code(name) = NEW_CARDS[name] || GameData::Pool.engine_code(CARDS.fetch(name), EXCEPTIONS)

  def fill_catalog
    rows = ALL_CARDS.map { |card| { engine_code: engine_code(card["nome"]), name: card["nome"], card_type: "Monster", source_page: 1 } }
    Card.insert_all!(rows.uniq { |row| row[:engine_code] })
    Catalog::Snapshot.reset!
  end

  def starter_deck(random) = { main: STARTER.shuffle(random:), extra: [], destiny: [] }

  def mixed_deck(random)
    extra, main = ALL_CARDS.partition { |card| card["tipos"].to_a.intersect?(Decks::Validator::EXTRA_DECK_TYPES) }
    codes = ->(cards, size) { cards.sample(size, random:).map { |card| engine_code(card["nome"]) } }
    { main: codes.call(main, 40), extra: codes.call(extra, 15), destiny: [] }
  end

  def play(seed, character:, bot_team:, random: Random.new(seed), bot_deck: character_deck(character, random), deck: starter_deck(random))
    match = Match.create!(mode: "1x1", banlist: false, destiny_draw: false, seed: Array.new(4) { random.rand(2**63) }, started_at: Time.current)
    match.players.create!(team: bot_team, seat: bot_team, character:, deck: bot_deck)
    match.players.create!(team: 1 - bot_team, seat: 1 - bot_team, deck:)
    robot = DuelRobot.new(random, deck[:main])
    match.start!
    game = Matches::Game.new(match)
    MAX_RESPONSES.times do
      break unless match.dueling?

      assert_equal 1 - bot_team, match.prompt_team, "semente #{seed}: a pergunta do computador ficou para a tela"
      answer(game, match.prompt_team, game.view(match.prompt_team)[:prompt], robot)
    end
    assert_equal "duel", match.finish_reason, "semente #{seed} (#{character}): o duelo não acabou na engine"
    match.winner_team == bot_team
  end

  def answer(game, team, prompt, robot)
    choice = robot.choose(prompt)
    tries = 0
    begin
      game.respond!(team, choice)
    rescue Duel::Session::InvalidResponse
      tries += 1
      raise "a engine recusou #{choice} em #{prompt}" unless prompt[:type] == "announce_card" && tries < 50

      choice = robot.choose(prompt)
      retry
    end
  end

  it "vence o robô que joga ao acaso na maioria dos duelos" do
    wins = (1..6).count { |seed| play(seed, character: "yugi", bot_team: seed % 2) }

    assert_operator wins, :>=, 5, "o computador venceu só #{wins} de 6"
  end

  PARTS.times do |part|
    it "termina o duelo com o deck de cada personagem, sem desistir e com um ensaio só por turno (#{part + 1} de #{PARTS})" do
      Bots::Rehearsal.any_instance.stubs(:late?).returns(true)
      Characters::Roster.all.each_with_index do |character, index|
        play(100 + index, character: character.id, bot_team: index % 2) if index % PARTS == part
      end
    end
  end

  it "termina o duelo mesmo com um monstro que cobra um tributo a cada ataque" do
    bot_deck = { main: [ engine_code("Panther Warrior") ] * 40, extra: [], destiny: [] }

    play(7, character: "yugi", bot_team: 0, bot_deck:)
  end

  it "robôs com cartas sorteadas de todas as épocas terminam o duelo, contra os personagens e contra outro sorteio" do
    Bots::Rehearsal.any_instance.stubs(:late?).returns(true) unless ENV.key?("DUELOS")
    fill_catalog
    first = Integer(ENV.fetch("SEMENTE", 1))
    problems = Array.new(Integer(ENV.fetch("DUELOS", 4))) { |index| first + index }.filter_map do |seed|
      random = Random.new(seed)
      character = Characters::Roster.all.sample(random:).id
      deck = mixed_deck(random)
      bot_deck = seed % 4 < 2 ? mixed_deck(random) : character_deck(character, random)
      play(seed, character:, bot_team: seed % 2, random:, deck:, bot_deck:)
      nil
    rescue Minitest::Assertion, StandardError => error
      "semente #{seed} (#{character}): #{error.class}: #{error.message.first(300)} #{error.backtrace.grep(%r{/app/}).first}"
    end

    assert_empty problems
  ensure
    Catalog::Snapshot.reset!
  end

  it "o replay refaz o duelo contra o computador até o fim, com os mesmos pontos de vida" do
    play(102, character: "yugi", bot_team: 1)
    match = Match.last
    replay = Matches::Replay.new(match)
    last = replay.frames(0, replay.turns).last[:view]

    assert_equal Matches::Game.new(match).view(0)[:sides].pluck(:lp), last[:sides].pluck(:lp)
  end
end
