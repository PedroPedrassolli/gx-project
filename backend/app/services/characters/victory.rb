module Characters
  class Victory
    def initialize(match)
      @match = match
    end

    def call
      bot = @match.bot
      player = @match.players.find { |item| item != bot }
      return unless bot && player.user_id && @match.winner_team == player.team

      character = Roster.find(bot.character)
      return unless character

      win = CharacterWin.create_or_find_by!(user_id: player.user_id, character: character.id)
      win.increment!(:wins)
      player.update!(rewards: player.rewards.to_h.merge(first_win(player, character))) if win.wins == 1
    end

    private

    def first_win(player, character)
      card = Card.find_by!(name: character.signature)
      CollectionCard.add!(player.user, { card.id => 1 })
      after = Roster.after(character)
      { card: card.summary,
        unlocked: ({ id: after.id, name: after.name } if after) }.compact
    end
  end
end
