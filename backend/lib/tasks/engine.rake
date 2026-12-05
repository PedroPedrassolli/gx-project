namespace :engine do
  desc "Confere se o script de cada carta do pool existe e carrega na engine (a CI roda no container)"
  task conferir: :environment do
    codes = GameData::Pool.codes(Rails.root.join("db/seeds/jogo"))
    missing = Duel::Engine.without_script(codes)
    errors = Duel::Engine.load_errors(codes)
    puts "#{codes.size} cartas do pool; #{missing.size} sem script; #{errors.size} erros ao carregar."
    abort "Sem script: #{missing.first(20).join(', ')}. Erros: #{errors.first(5).join(' | ')}" if missing.any? || errors.any?
  end
end
