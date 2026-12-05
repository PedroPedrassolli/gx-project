namespace :dados do
  desc "Baixa da Yugipedia os dados do jogo de referência para db/seeds/jogo (uns 3 minutos)"
  task jogo: :environment do
    export = GameData::Export.new(GameData::Yugipedia.new)
    directory = Rails.root.join("db/seeds/jogo")
    FileUtils.mkdir_p(directory)
    export.files.each { |name, content| File.write(directory.join(name), content) }
    puts export.checks
  end

  desc "Cruza o pool com os scripts e o BabelCDB da engine, as imagens do YGOPRODeck e as errata da Yugipedia"
  task cobertura: :environment do
    cards = YAML.safe_load_file(Rails.root.join("db/seeds/jogo/cartas.yml"))
    coverage = GameData::Coverage.new(cards:, database: GameData::Coverage.engine_database,
                                      scripts: GameData::Coverage.engine_scripts, images: GameData::Coverage.ygoprodeck_images)
    # Texto da época das cartas pré-errata: a versão que valia quando o jogo saiu.
    client = GameData::Yugipedia.new
    game = client.pages_by_id([ GameData::Export::GAME ]).fetch(GameData::Export::GAME)
    coverage.era_texts = GameData::EraText.new(client, GameData::Wikitext.release_date(game.text))
                                          .texts(coverage.pre_errata_names)
    File.write(Rails.root.join("db/seeds/jogo/cobertura.yml"), coverage.file)
    puts coverage.summary
  end
end
