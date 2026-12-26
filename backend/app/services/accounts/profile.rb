module Accounts
  class Profile
    def initialize(user)
      @user = user
    end

    def as_json(*)
      { nickname: @user.nickname, avatar: Avatars.current(@user), member_since: @user.created_at, level: @user.level,
        dp: Economy::Ledger.balance(@user), next_level:, record: (@user.player_record || PlayerRecord.new).summary,
        characters:, challenges: { done: @user.user_challenges.where(number: Economy::Challenges::SHOWN.pluck(:number)).count, total: Economy::Challenges::SHOWN.size },
        collection: Collections::Progress.new(@user).total, decks: @user.decks.count, avatars: Avatars.new(@user).list }
    end

    private

    def next_level
      return if @user.level >= Economy::Level::MAX

      from = @user.level_started_dp
      { earned: @user.dp_earned, from:, to: from + Economy::Level::DP_PER_LEVEL }
    end

    def characters
      won = @user.character_wins.pluck(:character).to_set
      roster = Characters::Roster.all
      beaten = roster.select { |character| won.include?(character.id) }
      images = Card.where(name: beaten.map(&:signature)).pluck(:name, :image_code).to_h
      { beaten: beaten.size, total: roster.size,
        cards: beaten.map { |character| { name: character.signature, image: images[character.signature] } } }
    end
  end
end
