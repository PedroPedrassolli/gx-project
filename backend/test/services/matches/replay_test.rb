require "test_helper"

class Matches::ReplayTest < ActiveSupport::TestCase
  CHAMBERLAIN = 44_430_454

  let(:match) do
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    2.times { |team| match.players.create!(team:, seat: team, deck: { main: [ CHAMBERLAIN ] * 40, extra: [] }) }
    Matches::Game.new(match).start!
    game = Matches::Game.new(match.reload)
    [ [ 0, { command: "summon", index: 0 } ], [ 0, { command: "end" } ], [ 1, { command: "summon", index: 0 } ] ].each do |team, choice|
      game.respond!(team, choice)
    end
    game.surrender!(1)
    match.reload
  end

  it "refaz o duelo turno a turno, com a mesa de quem assiste, sem tocar nas engines dos duelos" do
    replay = Matches::Replay.new(match)
    engines = Duel::Session::CACHE.size
    first = replay.frames(0, 1)

    assert_equal 2, replay.turns
    assert(first.all? { |frame| frame[:view][:turn] == 1 })
    assert_includes first.first[:view][:events].pluck(:type), "turn"
    assert_equal CHAMBERLAIN, first.last[:view][:sides][0][:monsters][2][:code]
    assert(first.last[:view][:sides][1][:hand].all? { |card| card[:hidden] })
    assert_equal engines, Duel::Session::CACHE.size
  end

  it "a regra do Pêndulo fica gravada na partida: o duelo e o replay usam a mesma, e deck sem Pêndulo segue a de sempre" do
    assert_not match.pendulum
    duel = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current)
    [ 94_415_058, CHAMBERLAIN ].each_with_index { |code, team| duel.players.create!(team:, seat: team, deck: { main: [ code ] * 40, extra: [] }) }
    duel.start!
    assert duel.reload.pendulum
    Matches::Game.new(duel).respond!(0, { command: "activate", index: 0 })
    Matches::Game.new(duel).surrender!(1)

    table = Matches::Replay.new(duel.reload).frames(0, 1).last[:view][:sides][0]
    assert_equal [ 94_415_058 ], table[:spells].compact.pluck(:code)
    duel.update!(pendulum: false)
    assert_raises(Duel::Session::InvalidResponse, Duel::ResponseEncoder::InvalidChoice) { Matches::Replay.new(duel.reload).frames(0, 1) }
  end

  it "o turno pedido traz só os quadros dele, vistos pelo time de quem assiste" do
    second = Matches::Replay.new(match).frames(1, 2)

    assert(second.all? { |frame| frame[:view][:turn] == 2 && frame[:view][:you] == 1 })
    assert_includes second.flat_map { |frame| frame[:view][:events].pluck(:type) }, "summon"
    assert_operator second.first[:step], :>, 0
  end

  it "cada evento do duelo aparece num quadro só, e a engine de cada pedido fecha no fim" do
    match
    Duel::EngineCache.any_instance.expects(:clear).twice
    replay = Matches::Replay.new(match)
    ids = [ 1, 2 ].flat_map { |turn| replay.frames(0, turn) }.flat_map { |frame| frame[:view][:events].pluck(:id) }

    assert_equal ids.uniq, ids
  end
end
