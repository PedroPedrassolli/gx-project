class AddFixedValueChecks < ActiveRecord::Migration[8.1]
  CHECKS = {
    deck_cards: { section: %w[main extra] },
    admin_actions: { kind: %w[promote demote ban unban adjust_dp end_match setting bug_report] },
    users: { age_group: %w[13-17 18+], role: %w[player admin] },
    bug_reports: { reason: %w[card_rules card_text card_image screen error duel other], state: %w[new seen resolved discarded] },
    rooms: { mode: %w[1x1], status: %w[waiting dueling], decision_seconds: [ 30, 60, 90, 180 ], duel_minutes: [ 20, 40, 60, 90 ] },
    matches: { status: %w[dueling finished], decision_seconds: [ 30, 60, 90, 180 ], duel_minutes: [ 20, 40, 60, 90 ] },
    match_players: { chain_mode: %w[auto always never] }
  }.freeze

  def change
    CHECKS.each do |table, columns|
      columns.each do |column, values|
        list = values.map { |value| value.is_a?(String) ? connection.quote(value) : value }.join(", ")
        add_check_constraint table, "#{column} IN (#{list})", name: "#{table}_#{column}_check"
      end
    end
  end
end
