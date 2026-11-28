namespace :admin do
  desc "Dá o papel de admin ao jogador do apelido em APELIDO"
  task promover: :environment do
    puts Admin::Roles.change(ENV.fetch("APELIDO"), "admin")
  end

  desc "Tira o papel de admin do jogador do apelido em APELIDO"
  task rebaixar: :environment do
    puts Admin::Roles.change(ENV.fetch("APELIDO"), "player")
  end
end
