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
      return { nickname: users[player.user_id]&.nickname || "Duelista", avatar: avatars[player.user_id] }.compact unless player.character

      character = Characters::Roster.find(player.character)
      { nickname: character&.name || "Duelista", character: player.character, image: images[character&.signature] }
    end

    def users
      @users ||= User.where(id: @matches.flat_map { |match| match.players.map(&:user_id) }).select(:id, :nickname, :avatar).index_by(&:id)
    end

    def avatars = @avatars ||= Accounts::Avatars.for_users(users.values)

    def images
      @images ||= Card.where(name: Characters::Roster.all.map(&:signature)).pluck(:name, :image_code).to_h
    end
  end
end
