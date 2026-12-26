require "test_helper"

class Admin::ModerationTest < ActiveSupport::TestCase
  include StarterDeckCards
  include CharacterCards

  def player(name, **options) = User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+", **options)

  let(:admin) { player("Crowler", role: "admin") }
  let(:jaden) { player("Jaden") }
  let(:syrus) { player("Syrus") }

  def moderation(reason = "Abuso no chat") = Admin::Moderation.new(admin, reason)

  def events(user) = Realtime::Publisher.current.events_for(user.id)

  def room_duel
    load_starter_deck_cards
    room = Room.create!(owner: jaden, code: "ABC234")
    [ jaden, syrus ].each_with_index do |user, seat|
      Decks::EraStarter.give_first(user)
      room.players.create!(user:, seat:, deck: user.decks.sole, ready: true)
    end
    [ room, Matches::Start.new(room).call ]
  end

  before { Realtime::Publisher.current.clear }

  it "banir grava o motivo e o prazo, apaga as sessões e registra a ação com o antes e o depois" do
    jaden.sessions.create!
    moderation.ban!(jaden, 30.days.from_now.end_of_day)

    assert_equal [ true, "Abuso no chat", 0 ], [ jaden.reload.banned?, jaden.ban_reason, jaden.sessions.count ]
    action = AdminAction.sole
    assert_equal [ "ban", admin.id, jaden.id, nil, "Abuso no chat" ],
                 [ action.kind, action.admin_id, action.user_id, action.before["ban_reason"], action.after["ban_reason"] ]
  end

  it "não bane a si mesmo nem outro admin, não aceita prazo no passado e não age sem motivo" do
    assert_equal "Você não pode banir a si mesmo.", assert_raises(Admin::Moderation::Refused) { moderation.ban!(admin, nil) }.message
    other = player("Sheppard", role: "admin")
    assert_equal "Admin não pode ser banido.", assert_raises(Admin::Moderation::Refused) { moderation.ban!(other, nil) }.message
    assert_equal "O prazo precisa ser depois de agora.", assert_raises(Admin::Moderation::Refused) { moderation.ban!(jaden, 1.day.ago) }.message
    assert_equal "Escreva o motivo.", assert_raises(Admin::Moderation::Refused) { moderation(" ") }.message
    assert_equal [ 0, false ], [ AdminAction.count, jaden.reload.banned? ]
  end

  it "o banido no meio do duelo da sala perde por desistência, e a sala dele fecha para quem ficou" do
    room, match = room_duel
    moderation.ban!(jaden, nil)

    team = match.players.find_by!(user: jaden).team
    assert_equal [ "finished", "surrender", 1 - team ], match.reload.values_at(:status, :finish_reason, :winner_team)
    assert_not Room.exists?(room.id)
    assert_equal [ "duel.ended", "room.closed" ], events(syrus).map(&:name)
  end

  it "o banido no duelo contra personagem perde por desistência" do
    load_starter_deck_cards
    load_character_cards("chumley")
    Decks::EraStarter.give_first(jaden)
    match = Characters::Challenge.new(jaden, Characters::Roster.find("chumley"), jaden.decks.sole).call
    moderation.ban!(jaden, nil)

    assert_equal [ "finished", "surrender", match.bot.team ], match.reload.values_at(:status, :finish_reason, :winner_team)
  end

  it "desbanir limpa o banimento e registra a ação" do
    jaden.update!(banned_at: 1.day.ago, ban_reason: "Spam")
    moderation("Engano").unban!(jaden)

    action = AdminAction.sole
    assert_equal [ false, nil ], [ jaden.reload.banned?, jaden.ban_reason ]
    assert_equal [ "unban", "Engano", "Spam", nil ], [ action.kind, action.reason, action.before["ban_reason"], action.after["ban_reason"] ]
  end

  it "o ajuste de DP entra no extrato com o motivo, para mais ou para menos, sem deixar saldo negativo" do
    moderation("Compensação do bug").adjust_dp!(jaden, 300)
    moderation("Correção").adjust_dp!(jaden, -100)

    assert_equal [ 200, 0 ], [ Economy::Ledger.balance(jaden), jaden.reload.dp_earned ]
    assert_equal [ [ 300, "admin", "Compensação do bug" ], [ -100, "admin", "Correção" ] ], jaden.dp_transactions.order(:id).pluck(:amount, :reason, :note)
    assert_equal [ [ { "dp" => 0 }, { "dp" => 300 } ], [ { "dp" => 300 }, { "dp" => 200 } ] ], AdminAction.order(:id).map { |action| [ action.before, action.after ] }
    error = assert_raises(Admin::Moderation::Refused) { moderation.adjust_dp!(jaden, -201) }
    assert_equal [ "O saldo não pode ficar negativo.", 2 ], [ error.message, AdminAction.count ]
    assert_equal "Diga quanto DP muda.", assert_raises(Admin::Moderation::Refused) { moderation.adjust_dp!(jaden, 0) }.message
    error = assert_raises(Admin::Moderation::Refused) { moderation.adjust_dp!(jaden, -1_000_001) }
    assert_equal "O ajuste vai até 1.000.000 DP, para mais ou para menos.", error.message
  end

  it "encerrar a partida travada acaba sem vencedor e sem prêmio, reabre a sala, avisa os dois e registra a ação" do
    room, match = room_duel
    Realtime::Publisher.current.clear
    moderation("Travou").end_match!(match)

    assert_equal [ "finished", "admin", nil ], match.reload.values_at(:status, :finish_reason, :winner_team)
    assert_equal [ "waiting", 0 ], [ room.reload.status, DpTransaction.count ]
    [ jaden, syrus ].each { |user| assert_equal [ "duel.ended", { id: match.id } ], [ events(user).sole.name, events(user).sole.data ] }
    assert_equal [ "end_match", match.id, nil ], AdminAction.sole.values_at(:kind, :match_id, :user_id)
    assert_equal "O duelo já acabou.", assert_raises(Admin::Moderation::Refused) { moderation.end_match!(match) }.message
  end

  it "o motivo precisa ser texto, com até 500 caracteres" do
    assert_equal "Escreva o motivo.", assert_raises(Admin::Moderation::Refused) { moderation([ "Spam" ]) }.message
    assert_equal "O motivo pode ter até 500 caracteres.", assert_raises(Admin::Moderation::Refused) { moderation("x" * 501) }.message
    moderation(" #{"x" * 500} ").unban!(jaden)
    assert_equal "x" * 500, AdminAction.sole.reason
  end
end

class Admin::ModerationConcurrencyTest < ActiveSupport::TestCase
  self.use_transactional_tests = false

  it "ajustes de DP ao mesmo tempo registram cada um o seu antes e depois" do
    jaden, admin = %w[Jaden Crowler].map do |name|
      User.create!(email: "#{name.downcase}@example.com", password: "duelista123", nickname: name, age_group: "18+")
    end
    Array.new(4) do
      Thread.new do
        ActiveRecord::Base.connection_pool.with_connection { Admin::Moderation.new(admin, "Bônus").adjust_dp!(User.find(jaden.id), 10) }
      end
    end.each(&:join)

    changes = AdminAction.where(user: jaden).order(:id).map { |action| [ action.before["dp"], action.after["dp"] ] }
    assert_equal [ [ 0, 10 ], [ 10, 20 ], [ 20, 30 ], [ 30, 40 ] ], changes.sort
  ensure
    AdminAction.delete_all
    [ jaden, admin ].each { |user| user&.destroy! }
  end
end
