require "test_helper"

class Api::MeControllerTest < ActionDispatch::IntegrationTest
  include StarterDeckCards

  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "13-17") }

  def log_in = post(api_session_path, params: { email: user.email, password: "duelista123" }, as: :json)

  before do
    load_starter_deck_cards
    Decks::StarterDeck.give_to(user)
  end

  describe "GET /api/me/export" do
    it "pede login" do
      get export_api_me_path

      assert_response :unauthorized
    end

    it "baixa um JSON com a conta, as sessões, a coleção e os decks, sem a senha" do
      other = User.create!(email: "syrus@example.com", password: "duelista123", nickname: "Syrus", age_group: "13-17")
      other.decks.create!(name: "Roid")
      log_in

      travel_to Time.zone.local(2026, 11, 8, 12) do
        get export_api_me_path
      end

      assert_response :success
      _(response.headers["Content-Disposition"]).must_include "filename=\"duel-project-meus-dados.json\""
      file = JSON.parse(response.body)
      _(file["exported_at"]).must_equal "2026-11-08T12:00:00.000-03:00"
      _(file["account"].keys).must_equal %w[email email_verified_at nickname age_group role terms_accepted_at created_at level dp_earned
                                            level_started_dp banned_at banned_until ban_reason avatar]
      _(file["account"]["email"]).must_equal "jaden@example.com"
      _(file["sessions"].size).must_equal 1
      _(file["collection"].sum { |card| card["quantity"] }).must_equal 55
      _(file["collection"]).must_include({ "card" => "Warrior Lady of the Wasteland", "quantity" => 2,
                                           "obtained_at" => user.collection_cards.first.obtained_at.as_json })
      _(file["decks"].map { |deck| deck["name"] }).must_equal [ "Deck inicial" ]
      _(file["decks"].first["cards"]).must_include({ "card" => "D.D. Assailant", "section" => "main", "quantity" => 1, "destiny" => true })
      _(response.body).wont_include "password"
      _(response.body).wont_include "Syrus"
    end

    it "traz também o DP, os pacotes, as partidas, os desafios, as missões, os códigos e as conversões (F4)" do
      card = Card.find_by!(name: "D.D. Assailant")
      pack = Pack.create!(name: "Pacote de teste", position: 99, price: 50, cards_per_pack: 1, source_revision: 1)
      Economy::Ledger.post!(user, 100, reason: "duel", key: "teste:1", note: "duelo")
      user.pack_openings.create!(pack:, purchase_key: "k1", position: 0, seed: 1, cards: [ { id: card.id, rarity: "common", new: true } ])
      match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current,
                            status: "finished", winner_team: 0, finished_at: Time.current)
      match.players.create!(team: 0, seat: 0, user:, deck: { main: [], extra: [] }, rewards: { total: 42 },
                            chain_mode: "always", self_chain: true, choose_order: true)
      user.user_challenges.create!(number: 26, match:)
      user.mission_completions.create!(mission: "carta_da_semana", period: "2026-W46", card:, match:)
      user.code_unlocks.create!(code: "↑↑↓↓")
      user.card_conversions.create!(key: "c1", amount: 10, spent: { card.id => 10 }, seed: 1, card:, new_card: false)
      user.character_wins.create!(character: "chumley", wins: 3)
      user.character_wins.create!(character: "gx-antigo", wins: 1)
      user.starter_deck_receipts.create!(era: "5ds")
      log_in

      get export_api_me_path

      file = JSON.parse(response.body)
      _(file["dp"].map { |row| row.slice("amount", "balance_after", "reason") }).must_equal [ { "amount" => 100, "balance_after" => 100, "reason" => "duel" } ]
      _(file["pack_openings"].map { |row| row.slice("pack", "cards") }).must_equal [ { "pack" => "Pacote de teste", "cards" => [ "D.D. Assailant" ] } ]
      _(file["matches"].map { |row| row.slice("result", "dp", "chain_mode", "self_chain", "choose_order") })
        .must_equal [ { "result" => "vitória", "dp" => 42, "chain_mode" => "always", "self_chain" => true, "choose_order" => true } ]
      _(file["challenges"].map { |row| row.slice("number", "label") }).must_equal [ { "number" => 26, "label" => "Empatar um duelo" } ]
      _(file["missions"].map { |row| row.slice("mission", "period", "card") }).must_equal [ { "mission" => "Carta da semana", "period" => "2026-W46", "card" => "D.D. Assailant" } ]
      _(file["secret_codes"].map { |row| row["code"] }).must_equal [ "↑↑↓↓" ]
      _(file["conversions"].map { |row| row.slice("spent", "card") }).must_equal [ { "spent" => { "D.D. Assailant" => 10 }, "card" => "D.D. Assailant" } ]
      _(file["characters"].map { |row| row.slice("character", "wins") }).must_equal [ { "character" => "Chumley", "wins" => 3 }, { "character" => "gx-antigo", "wins" => 1 } ]
      _(file["starter_decks"].pluck("era")).must_equal [ "5D's" ]
    end

    it "traz o banimento e as ações do admin na conta, sem dizer quem foi o admin" do
      admin = User.create!(email: "crowler@example.com", password: "duelista123", nickname: "Crowler", age_group: "18+", role: "admin")
      AdminAction.create!(admin:, user:, kind: "adjust_dp", reason: "Compensação", before: { "dp" => 0 }, after: { "dp" => 50 })
      log_in
      user.update_columns(banned_until: 3.days.from_now)
      get export_api_me_path

      file = JSON.parse(response.body)
      _(file["admin_actions"]).must_equal [ { "kind" => "adjust_dp", "reason" => "Compensação", "before" => { "dp" => 0 }, "after" => { "dp" => 50 },
                                              "created_at" => AdminAction.sole.created_at.as_json } ]
    end
  end

  describe "GET /api/me/export com reports" do
    it "traz os reports de problema da conta, sem a nota interna do admin" do
      card = Card.create!(engine_code: 1, name: "Carta Reportada", source_revision: 1)
      report = BugReport.create!(reason: "card_rules", user:, card:, note: "Efeito errado", context: { "route" => "/cartas" },
                                 user_agent: "Firefox/140", admin_note: "Interno")
      BugReport.create!(reason: "screen")
      log_in
      get export_api_me_path

      _(JSON.parse(response.body)["bug_reports"]).must_equal [ { "number" => report.id, "reason" => "card_rules", "note" => "Efeito errado",
                                                                 "card" => "Carta Reportada", "context" => { "route" => "/cartas" },
                                                                 "user_agent" => "Firefox/140", "state" => "new", "created_at" => report.created_at.as_json } ]
    end
  end

  describe "DELETE /api/me" do
    it "não apaga com a senha errada" do
      log_in
      delete api_me_path, params: { password: "errada123" }, as: :json

      assert_response :unprocessable_content
      _(response.parsed_body["error"]["fields"]).must_equal({ "password" => [ "não confere" ] })
      _(User.exists?(user.id)).must_equal true
    end

    it "apaga a conta e tudo dela, e sai" do
      BugReport.create!(reason: "screen", user:)
      log_in
      delete api_me_path, params: { password: "duelista123" }, as: :json

      assert_response :no_content
      _([ User.count, Session.count, Deck.count, DeckCard.count, CollectionCard.count, BugReport.count ]).must_equal [ 0, 0, 0, 0, 0, 0 ]
      get api_session_path
      _(response.parsed_body["user"]).must_be_nil
    end

    it "no meio do duelo conta como desistência, e quem ficou vê o fim do duelo e a sala fechar" do
      other = User.create!(email: "syrus@example.com", password: "duelista123", nickname: "Syrus", age_group: "18+")
      Decks::StarterDeck.give_to(other)
      room = Room.create!(owner: user, code: "ABC234", decision_seconds: nil, duel_minutes: nil)
      [ user, other ].each_with_index { |player, seat| room.players.create!(user: player, seat:, deck: player.decks.sole, ready: true) }
      match = Matches::Start.new(room, first_seat: 0).call
      Realtime::Publisher.current.clear
      log_in
      delete api_me_path, params: { password: "duelista123" }, as: :json

      _(match.reload.values_at(:status, :finish_reason, :winner_team)).must_equal [ "finished", "surrender", 1 ]
      _(Match.current_for(other)).must_be_nil
      _(Realtime::Publisher.current.events_for(other.id).map { |event| [ event.name, event.data ] })
        .must_equal [ [ "duel.ended", { id: match.id } ], [ "room.closed", { code: "ABC234" } ] ]
    end

    it "exporta e apaga tudo o que aponta para a conta, em toda tabela" do
      _(references_to_users.sort).must_equal EXPORTED.keys.sort

      fill_every_table
      log_in
      _(references_to_users.select { |reference| rows_of_user(reference).zero? }).must_be_empty

      get export_api_me_path
      _(EXPORTED.values.uniq.reject { |key| response.parsed_body[key].present? }).must_be_empty

      delete api_me_path, params: { password: "duelista123" }, as: :json
      assert_response :no_content
      _(references_to_users.sum { |reference| rows_of_user(reference) }).must_equal 0
    end
  end

  EXPORTED = {
    "admin_actions.admin_id" => "moderation", "admin_actions.user_id" => "admin_actions", "bug_reports.user_id" => "bug_reports",
    "card_conversions.user_id" => "conversions", "character_wins.user_id" => "characters", "character_unlocks.user_id" => "kept_unlocks",
    "code_unlocks.user_id" => "secret_codes",
    "collection_cards.user_id" => "collection", "decks.user_id" => "decks", "dp_transactions.user_id" => "dp",
    "game_settings.updated_by_id" => "moderation", "match_players.user_id" => "matches", "mission_completions.user_id" => "missions",
    "pack_openings.user_id" => "pack_openings", "player_records.user_id" => "duel_record", "room_players.user_id" => "room",
    "rooms.owner_id" => "room", "sessions.user_id" => "sessions",
    "starter_deck_receipts.user_id" => "starter_decks", "user_challenges.user_id" => "challenges"
  }.freeze

  def db = ActiveRecord::Base.connection

  def references_to_users
    db.tables.flat_map do |table|
      db.foreign_keys(table).select { |key| key.to_table == "users" }.map { |key| "#{table}.#{key.column}" }
    end
  end

  def rows_of_user(reference)
    table, column = reference.split(".")
    db.select_value("SELECT COUNT(*) FROM #{db.quote_table_name(table)} WHERE #{db.quote_column_name(column)} = #{user.id}")
  end

  def fill_every_table
    other = User.create!(email: "syrus@example.com", password: "duelista123", nickname: "Syrus", age_group: "13-17")
    card = Card.find_by!(name: "D.D. Assailant")
    pack = Pack.create!(name: "Pacote de teste", position: 99, price: 50, cards_per_pack: 1, source_revision: 1)
    match = Match.create!(mode: "1x1", banlist: true, destiny_draw: false, seed: [ 1, 2, 3, 4 ], started_at: Time.current, finished_at: Time.current, status: "finished")
    match.players.create!(team: 0, seat: 0, user:, deck: { main: [], extra: [] })
    Room.create!(owner: user, code: Room.new_code).players.create!(user:, seat: 0)
    AdminAction.create!(admin: user, user: other, kind: "adjust_dp", reason: "Compensação", before: { "dp" => 0 }, after: { "dp" => 5 })
    AdminAction.create!(user:, kind: "promote", reason: "Promovido")
    GameSetting.create!(key: "shop", value: { "enabled" => true, "message" => "" }, updated_by: user)
    BugReport.create!(reason: "screen", user:)
    Economy::Ledger.post!(user, 100, reason: "duel", key: "teste:1", note: "duelo")
    PlayerRecord.create!(user:, player_wins: 1)
    user.pack_openings.create!(pack:, purchase_key: "k1", position: 0, seed: 1, cards: [ { id: card.id, rarity: "common", new: true } ])
    user.user_challenges.create!(number: 26, match:)
    user.mission_completions.create!(mission: "carta_da_semana", period: "2026-W46", card:, match:)
    user.code_unlocks.create!(code: "↑↑↓↓")
    user.card_conversions.create!(key: "c1", amount: 10, spent: { card.id => 10 }, seed: 1, card:, new_card: false)
    user.character_wins.create!(character: "chumley", wins: 1)
    user.character_unlocks.create!(character: "zane")
    user.starter_deck_receipts.create!(era: "gx")
  end
end
