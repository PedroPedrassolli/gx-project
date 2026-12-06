module Accounts
  class Avatars
    DORMS = { "red" => "Dormitório vermelho", "yellow" => "Dormitório amarelo", "blue" => "Dormitório azul" }.freeze
    CHARACTER = "character:".freeze

    class Refused < StandardError; end

    def self.current(user) = for_users([ user ])[user.id]

    def self.for_users(users)
      characters = users.to_h { |user| [ user.id, character_for(user.avatar) ] }.compact
      beaten = beaten_pairs(characters)
      images = characters.empty? ? {} : Card.where(name: characters.values.map(&:signature).uniq).pluck(:name, :image_code).to_h
      users.to_h do |user|
        key = user.avatar
        character = characters[user.id]
        avatar = { key: } if DORMS.key?(key)
        avatar = { key:, image: images[character.signature] } if character && beaten.include?([ user.id, character.id ])
        [ user.id, avatar ]
      end
    end

    def self.beaten_pairs(characters)
      return Set.new if characters.empty?

      CharacterWin.where(user_id: characters.keys, character: characters.values.map(&:id).uniq).pluck(:user_id, :character).to_set
    end
    private_class_method :beaten_pairs

    def self.character_for(key) = (Characters::Roster.find(key.delete_prefix(CHARACTER)) if key.to_s.start_with?(CHARACTER))

    def initialize(user)
      @user = user
    end

    def list
      beaten = @user.character_wins.pluck(:character).to_set
      images = Card.where(name: Characters::Roster.all.map(&:signature)).pluck(:name, :image_code).to_h
      dorms = DORMS.map { |key, label| { key:, label:, unlocked: true } }
      dorms + Characters::Roster.all.map do |character|
        { key: "#{CHARACTER}#{character.id}", label: character.name, image: images[character.signature], unlocked: beaten.include?(character.id) }
      end
    end

    def choose!(key)
      raise Refused, "Escolha um avatar da lista." unless key.is_a?(String) && (DORMS.key?(key) || self.class.character_for(key))

      character = self.class.character_for(key)
      raise Refused, "Vença #{character.name} para usar esta carta." if character && !@user.character_wins.exists?(character: character.id)

      @user.update!(avatar: key)
    end
  end
end
