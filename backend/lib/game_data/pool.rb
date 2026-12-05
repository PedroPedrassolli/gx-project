require "yaml"

module GameData
  module Pool
    module_function

    def exceptions(seeds)
      YAML.safe_load_file(File.join(seeds, "cobertura.yml"))["excecoes"].to_h { |item| [ key(item), item ] }
    end

    def key(card) = card.values_at("nome", "passcode", "numero_interno")

    def engine_code(card, exceptions)
      exception = exceptions[key(card)]
      return card["passcode"] unless exception

      exception["codigo"] unless exception["motivo"] == "tirar_do_pool"
    end

    def codes(seeds) = each_code(seeds) { |card, exceptions| engine_code(card, exceptions) }

    def image_code(card, exceptions)
      exception = exceptions[key(card)]
      return card["passcode"] unless exception

      case exception["imagem"]
      when Integer then exception["imagem"]
      when "yugipedia" then exception["codigo"]
      when true then exception["motivo"] == "usar_oficial" ? exception["codigo"] : card["passcode"]
      end
    end

    def image_codes(seeds)
      each_code(seeds) { |card, exceptions| image_code(card, exceptions) unless yugipedia?(card, exceptions) }
    end

    def yugipedia_cards(seeds)
      each_code(seeds) do |card, exceptions|
        { code: exceptions[key(card)]["codigo"], name: card["nome"], source: card["fonte"] } if yugipedia?(card, exceptions)
      end
    end

    def yugipedia?(card, exceptions) = exceptions.dig(key(card), "imagem") == "yugipedia"

    def each_code(seeds)
      exceptions = exceptions(seeds)
      YAML.safe_load_file(File.join(seeds, "cartas.yml")).filter_map { |card| yield card, exceptions }.uniq
    end
  end
end
