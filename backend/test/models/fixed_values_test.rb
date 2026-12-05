require "test_helper"

class FixedValuesTest < ActiveSupport::TestCase
  CHECKED = {
    [ "deck_cards", "section" ] => DeckCard::SECTIONS,
    [ "admin_actions", "kind" ] => AdminAction::KINDS,
    [ "users", "age_group" ] => User::AGE_GROUPS,
    [ "users", "role" ] => User::ROLES,
    [ "bug_reports", "reason" ] => BugReport::REASONS.keys,
    [ "bug_reports", "state" ] => BugReport::STATES,
    [ "rooms", "mode" ] => Room::SEATS.keys,
    [ "rooms", "status" ] => %w[waiting dueling],
    [ "rooms", "decision_seconds" ] => Matches::Clock::DECISIONS.keys,
    [ "rooms", "duel_minutes" ] => Matches::Clock::DUELS,
    [ "matches", "status" ] => %w[dueling finished],
    [ "matches", "decision_seconds" ] => Matches::Clock::DECISIONS.keys,
    [ "matches", "duel_minutes" ] => Matches::Clock::DUELS,
    [ "match_players", "chain_mode" ] => MatchPlayer::CHAIN_MODES
  }.freeze

  def allowed_in_database(table, column)
    check = ActiveRecord::Base.connection.check_constraints(table).find { |constraint| constraint.name == "#{table}_#{column}_check" }
    return [] unless check

    check.expression.scan(/'([^']*)'|\b(\d+)\b/).map { |text, number| text || number.to_i }
  end

  it "o banco aceita só os valores que o modelo aceita, coluna por coluna" do
    CHECKED.each do |(table, column), values|
      _(allowed_in_database(table, column).sort_by(&:to_s)).must_equal values.sort_by(&:to_s), "#{table}.#{column}"
    end
  end

  it "o banco recusa valor fora da lista mesmo pulando a validação do modelo" do
    user = User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "18+")

    { role: "dono", age_group: "12" }.each do |column, value|
      _ { User.transaction(requires_new: true) { user.update_column(column, value) } }.must_raise ActiveRecord::CheckViolation
    end
    _(user.reload.slice(:role, :age_group)).must_equal({ "role" => "player", "age_group" => "18+" })
  end
end
