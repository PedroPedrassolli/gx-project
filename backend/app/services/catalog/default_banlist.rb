module Catalog
  class DefaultBanlist
    COPIES = { "proibida" => 0, "limitada" => 1, "semi_limitada" => 2 }.freeze

    def initialize(directory)
      @directory = Pathname(directory)
    end

    def source = file["fonte"]

    def statuses
      listed.to_h { |name, status| [ name, status_for_characters(status, character_copies[name]) ] }.compact
    end

    private

    def file = @file ||= YAML.safe_load_file(@directory.join("banlist.yml"))
    def listed = (file["cartas"] + file["texto_antigo"].to_a).to_h { |card| card.values_at("nome", "status") }
    def status_for_characters(status, copies) = copies > COPIES.fetch(status) ? COPIES.key(copies) : status

    def character_copies
      @character_copies ||= character_decks.each_with_object(Hash.new(0)) do |deck, most|
        rows = deck["principal"].to_a + deck["extra"].to_a
        rows.group_by { |row| row["nome"] }.each { |name, same| most[name] = [ most[name], same.sum { |row| row["quantidade"] } ].max }
      end
    end

    def character_decks
      @directory.glob("{,novos_}personagens{,_dm}.yml").flat_map { |path| YAML.safe_load_file(path)["personagens"].pluck("deck") }
    end
  end
end
