require "yaml"
require_relative "pictures"

module GameData
  module Pool
    module_function

    def exceptions(seeds)
      prints = YAML.safe_load_file(File.join(seeds, "impressoes.yml")).merge(artist_pictures(seeds))
      YAML.safe_load_file(File.join(seeds, "cobertura.yml"))["excecoes"].to_h do |item|
        [ key(item), item.merge("impressao" => prints[item["nome"]]) ]
      end
    end

    def artist_pictures(seeds) = rows(seeds, "artistas.yml").to_h { |card| card.values_at("nome", "imagem") }

    def key(card) = card.values_at("nome", "passcode", "numero_interno")

    def engine_code(card, exceptions)
      exception = exceptions[key(card)]
      return card["passcode"] unless exception

      exception["codigo"] unless exception["motivo"] == "tirar_do_pool"
    end

    def codes(seeds) = each_code(seeds) { |card, exceptions| engine_code(card, exceptions) } + new_cards(seeds).map { |card| card["passcode"] }

    def new_cards(seeds) = rows(seeds, "novas_eras.yml")
    def new_packs(seeds) = rows(seeds, "novos_pacotes.yml")
    def dm_cards(seeds) = rows(seeds, "cartas_do_dm.yml").to_set
    def dm_shelf(seeds) = rows(seeds, "pacotes_por_epoca.yml").index_by { |pack| pack["nome"] }

    def rows(seeds, name)
      file = File.join(seeds, name)
      File.exist?(file) ? YAML.safe_load_file(file) : []
    end

    def image_code(card, exceptions)
      source = image_source(card, exceptions)
      source && Pictures.code(source)
    end

    def image_source(card, exceptions)
      exception = exceptions[key(card)]
      return card["passcode"] unless exception
      return exception["impressao"] if exception["impressao"]
      return exception["imagem"] if exception["imagem"].is_a?(Integer)

      exception["codigo"] if exception["imagem"]
    end

    def pictures(seeds)
      each_code(seeds) do |card, exceptions|
        source = image_source(card, exceptions)
        source && [ Pictures.code(source), Pictures.url(source) ]
      end
    end

    def new_image_code(card) = Pictures::NEW + card["passcode"]
    def new_pictures(seeds) = new_cards(seeds).map { |card| [ new_image_code(card), Pictures.url(card["passcode"]) ] }

    def each_code(seeds)
      exceptions = exceptions(seeds)
      YAML.safe_load_file(File.join(seeds, "cartas.yml")).filter_map { |card| yield card, exceptions }.uniq
    end
  end
end
