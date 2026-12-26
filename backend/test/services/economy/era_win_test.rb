require "test_helper"

class Economy::EraWinTest < ActiveSupport::TestCase
  def win(eras = { "gx" => 40 }, character: "yuya", turns: 6) = Economy::EraWin.new(eras:, rival: character, turns:)

  it "a regra olha a época e o nome do rival, a época do deck, os turnos e as cartas de cada época" do
    mixed = { "gx" => 20, "5ds" => 10, "zexal" => 5, "arcv" => 5 }

    assert win.fits?("contra_era" => "arcv", "deck_ate" => "gx")
    assert_not win.fits?("contra_era" => "5ds")
    assert_not win(mixed).fits?("contra_era" => "arcv", "deck_ate" => "gx")
    assert win({ "gx" => 10, "5ds" => 30 }).fits?("deck_ate" => "zexal")
    assert win(mixed, character: "yugi", turns: 5).fits?("contra" => "yugi", "deck_da_era" => "arcv", "turnos" => 5)
    assert_not win(mixed, character: "yugi", turns: 6).fits?("contra" => "yugi", "turnos" => 5)
    assert win(mixed).fits?("cartas_de_cada_era" => 5)
    assert_not win(mixed).fits?("cartas_de_cada_era" => 6)
    assert_not win.fits?("cartas_de_cada_era" => 1)
  end

  it "o rival mais novo é o personagem de uma época depois da do deck; jogador não conta" do
    assert_predicate win, :newer_rival?
    assert_not win(character: "yugi").newer_rival?
    assert_not win({ "arcv" => 1 }).newer_rival?
    assert_not win(character: nil).newer_rival?
    assert_not win(character: nil).fits?("contra_era" => "gx")
    assert_not win(character: nil).fits?("contra" => "yugi")
  end

  it "o deck só do DM está atrás do GX, e DM e GX seguem juntos nas outras regras" do
    old = { "dm" => 40 }
    mixed = { "dm" => 3, "gx" => 2, "5ds" => 5, "zexal" => 5, "arcv" => 5 }

    assert_equal [ "dm", true ], [ win(old).deck_era, win(old, character: "chumley").newer_rival? ]
    assert win(old).fits?("contra_era" => "arcv", "deck_ate" => "gx")
    assert win(mixed).fits?("cartas_de_cada_era" => 5)
    assert_not win(mixed).fits?("cartas_de_cada_era" => 6)
  end

  it "lê o deck da partida, contando as cópias, e o deck sem carta conhecida é do começo" do
    Card.create!(engine_code: 1, name: "Old", source_revision: 1)
    Card.create!(engine_code: 2, name: "New", source_revision: 1, era: "zexal")
    match = Match.create!(mode: "1x1", banlist: false, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current, turn: 4)
    match.players.create!(team: 1, seat: 1, deck: {}, character: "yuya")
    copies = ->(deck) { Economy::EraWin.of(match.players.create!(team: 0, seat: 0, deck:)) }

    mixed = copies.call({ main: [ 1, 1, 2, 2, 2 ], extra: [ 2 ] })
    assert_equal [ "zexal", true ], [ mixed.deck_era, mixed.newer_rival? ]
    match.players.find_by!(team: 0).destroy!
    assert_equal "gx", copies.call({}).deck_era
  end

  it "no duelo entre jogadores, sem personagem, nenhum rival é mais novo" do
    match = Match.create!(mode: "1x1", banlist: false, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current, turn: 4)
    match.players.create!(team: 1, seat: 1, deck: {})

    assert_not Economy::EraWin.of(match.players.create!(team: 0, seat: 0, deck: {})).newer_rival?
  end
end
