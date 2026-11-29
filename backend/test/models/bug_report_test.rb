require "test_helper"

class BugReportTest < ActiveSupport::TestCase
  let(:jaden) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "Jaden", age_group: "18+") }

  def report(**attributes) = BugReport.new(reason: "screen", **attributes)

  def errors_on(record, attribute) = record.tap(&:valid?).errors[attribute]

  def match_with(user)
    Match.create!(banlist: false, destiny_draw: false, seed: [ 1 ], started_at: Time.current).tap do |match|
      match.players.create!(user:, team: 0, seat: 0, deck: {})
    end
  end

  it "aceita só os motivos da lista e pede o texto em \"Outro\"" do
    assert report.valid?
    assert_equal [ "não está na lista" ], errors_on(report(reason: "spam"), :reason)
    assert_equal [ "conte o que aconteceu" ], errors_on(report(reason: "other", note: "  "), :note)
    assert report(reason: "other", note: "O botão some").valid?
  end

  it "limita a observação a 1.000 caracteres e o contexto a 16 KB" do
    assert report(note: "a" * 1_000).valid?
    assert_equal [ "é longo demais (máximo de 1000 caracteres)" ], errors_on(report(note: "a" * 1_001), :note)
    assert_equal [ "passou de 16 KB" ], errors_on(report(context: { "route" => "a" * 16.kilobytes }), :context)
  end

  it "a observação e a nota do admin perdem caracteres de controle e de inversão de texto, e guardam as linhas" do
    item = report(note: "Tela\u202E quebrada\u0007\nlinha 2", admin_note: " ok\u200B ")
    assert_equal [ "Tela quebrada\nlinha 2", "ok" ], [ item.note, item.admin_note ]
  end

  it "a carta precisa existir" do
    card = Card.create!(engine_code: 89631139, name: "Blue-Eyes White Dragon", source_revision: 1)

    assert report(card_id: card.id).valid?
    assert_equal [ "não foi encontrada" ], errors_on(report(card_id: 0), :card)
  end

  it "marca quando foi resolvido ou descartado, desmarca se voltar e só aceita os estados da lista" do
    record = report.tap(&:save!)
    assert_equal [ "new", nil ], [ record.state, record.closed_at ]

    travel_to Time.zone.local(2026, 11, 28, 12) do
      record.update!(state: "resolved")
      assert_equal Time.current, record.closed_at
    end
    record.update!(state: "seen")
    assert_nil record.closed_at
    record.update!(state: "discarded")
    assert record.closed_at
    record.state = "closed"
    assert_equal [ "não está na lista" ], errors_on(record, :state)
  end

  it "liga a partida do contexto só quando quem mandou jogou nela" do
    match = match_with(jaden)
    context = { "duel" => { "match_id" => match.id } }

    assert_equal match, BugReport.create!(reason: "duel", user: jaden, context:).match
    assert_nil BugReport.create!(reason: "duel", context:).match
    other = User.create!(email: "syrus@example.com", password: "duelista123", nickname: "Syrus", age_group: "18+")
    assert_nil BugReport.create!(reason: "duel", user: other, context:).match
  end

  it "a partida apagada sai do report, que fica" do
    record = BugReport.create!(reason: "duel", user: jaden, context: { "duel" => { "match_id" => match_with(jaden).id } })
    Match.destroy_all

    assert_nil record.reload.match_id
  end
end
