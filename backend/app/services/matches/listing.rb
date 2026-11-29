module Matches
  class Listing
    def initialize(matches, user)
      @matches = matches
      @user = user
    end

    def rows
      @matches.map do |match|
        mine = match.players.find { |player| player.user_id == @user.id }
        other = match.players.find { |player| player != mine }
        { id: match.id, result: result(match, mine), finish_reason: match.finish_reason, win_reason: match.win_reason,
          seconds: (match.finished_at - match.started_at).to_i, deck: mine.deck["name"], dp: mine.rewards&.dig("total"),
          team: mine.team, finished_at: match.finished_at, opponent: opponent(other) }
      end
    end

    private

    def result(match, mine)
      return "draw" if match.winner_team.nil?

      match.winner_team == mine.team ? "win" : "loss"
    end

    def opponent(player)
      return { nickname: nicknames[player.user_id] || "Duelista" } unless player.character

      character = Characters::Roster.find(player.character)
      { nickname: character&.name || "Duelista", character: player.character, image: images[character&.signature] }
    end

    def nicknames
      @nicknames ||= User.where(id: @matches.flat_map { |match| match.players.map(&:user_id) }).pluck(:id, :nickname).to_h
    end

    def images
      @images ||= Card.where(name: Characters::Roster.all.map(&:signature)).pluck(:name, :image_code).to_h
    end
  end
end
