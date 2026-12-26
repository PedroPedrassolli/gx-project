module Characters
  module Unlocks
    module_function

    def keep(previous_order, roster = Roster.all)
      now = Time.current
      rows = CharacterWin.where(wins: 1..).pluck(:user_id, :character).group_by(&:first).flat_map do |user_id, wins|
        lost(previous_order, roster, wins.to_set(&:last)).map { |character| { user_id:, character:, created_at: now } }
      end
      CharacterUnlock.insert_all(rows, unique_by: %i[user_id character]) if rows.any?
      rows.size
    end

    def lost(previous_order, roster, beaten)
      previous = roster.to_h { |character| [ character.id, character.previous ] }
      previous_order.each_cons(2).filter_map do |before, id|
        id if beaten.include?(before) && !beaten.include?(id) && previous[id] && !beaten.include?(previous[id])
      end
    end
  end
end
