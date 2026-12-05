module Characters
  class Progress
    def initialize(user)
      @wins = user.character_wins.pluck(:character, :wins).to_h
    end

    def wins(character) = @wins.fetch(character.id, 0)

    def unlocked?(character)
      previous = Roster.before(character)
      previous.nil? || wins(previous).positive?
    end
  end
end
