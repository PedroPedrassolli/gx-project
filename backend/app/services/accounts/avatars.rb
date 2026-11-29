module Accounts
  class Avatars
    DORMS = { "red" => "Dormitório vermelho", "yellow" => "Dormitório amarelo", "blue" => "Dormitório azul" }.freeze
    CHARACTER = "character:".freeze

    class Refused < StandardError; end

    def self.current(user)
      key = user.avatar
      return { key: } if DORMS.key?(key)

      character = character_for(key)
      return unless character && user.character_wins.exists?(character: character.id)

      { key:, image: Card.where(name: character.signature).pick(:image_code) }
    end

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
