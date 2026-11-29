# Limite de tentativas no login e no cadastro (escopo 6; ADR 0008). Os contadores ficam no
# Rails.cache, que em produção é o Solid Cache no Postgres: a memória de cada instância da
# Vercel não é dividida entre elas. Nos testes o cache é nulo, e nada é barrado.

login = ->(request) { request.post? && request.path == "/api/session" }

# IP de quem fez o pedido. Na Vercel, o X-Real-IP vem da própria Vercel, que sobrescreve o
# que o navegador mandar; fora dela (testes e desenvolvimento), vale o IP da conexão.
client_ip = ->(request) { request.get_header("HTTP_X_REAL_IP").presence || request.ip }
sign_up = ->(request) { request.post? && request.path == "/api/registrations" }

# E-mail do JSON do pedido, do jeito que fica guardado. O Rack::Attack roda antes de o
# Rails ler o corpo, então lê aqui e volta o corpo para o começo.
email = lambda do |request|
  data = JSON.parse(request.body.read)
  request.body.rewind
  data["email"].to_s.strip.downcase.presence if data.is_a?(Hash)
rescue JSON::ParserError
  nil
end

# Login: 5 por minuto por e-mail (quem tenta senhas de uma conta) e 30 por minuto por IP.
Rack::Attack.throttle("login por e-mail", limit: 5, period: 1.minute) do |request|
  email.call(request) if login.call(request)
end

Rack::Attack.throttle("login por IP", limit: 30, period: 1.minute) do |request|
  client_ip.call(request) if login.call(request)
end

# Cadastro: 10 por hora por IP (escola e casa dividem o mesmo IP).
Rack::Attack.throttle("cadastro por IP", limit: 10, period: 1.hour) do |request|
  client_ip.call(request) if sign_up.call(request)
end

# Troca de senha: 5 pedidos por hora por e-mail e 20 por hora por IP.
password_reset = ->(request) { request.post? && request.path == "/api/password" }

Rack::Attack.throttle("troca de senha por e-mail", limit: 5, period: 1.hour) do |request|
  email.call(request) if password_reset.call(request)
end

Rack::Attack.throttle("troca de senha por IP", limit: 20, period: 1.hour) do |request|
  client_ip.call(request) if password_reset.call(request)
end

# Reenvio do e-mail de confirmação: 5 por hora por IP (cada um gasta da cota do Brevo).
Rack::Attack.throttle("reenvio de confirmação por IP", limit: 5, period: 1.hour) do |request|
  client_ip.call(request) if request.post? && request.path == "/api/email_verification"
end

# Salas, partidas e tempo real (GXP-67; ADR 0012): limites folgados para gente de verdade (duas
# pessoas na mesma casa dividem o IP) que barram robô. Cada pedido mexe no banco ou na engine,
# e as mudanças saem pelo Ably, que tem cota no plano grátis.
match_path = %r{\A/api/matches/\d+}

# A loja: o código secreto não pode ser adivinhado na força bruta, e a compra e a conversão
# não precisam de mais do que isso.
Rack::Attack.throttle("códigos da loja por IP", limit: 10, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path == "/api/shop/codes"
end

Rack::Attack.throttle("loja por IP", limit: 60, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path.start_with?("/api/shop")
end

# Criar, entrar, sair, ficar pronto e tirar alguém: 60 por minuto por IP.
Rack::Attack.throttle("salas por IP", limit: 60, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path.start_with?("/api/rooms")
end

# Jogadas e desistência: 240 por minuto por IP (4 por segundo; ninguém joga tão rápido).
Rack::Attack.throttle("jogadas por IP", limit: 240, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path.match?(match_path)
end

# Consultas da mesa: 240 por minuto por IP (sem tempo real, cada tela consulta a cada 2 s).
Rack::Attack.throttle("mesa por IP", limit: 240, period: 1.minute) do |request|
  client_ip.call(request) if request.get? && request.path.match?(match_path)
end

# Duelo contra personagem: 10 por minuto por IP. Cada um liga a engine (GXP-110).
Rack::Attack.throttle("duelos contra personagem por IP", limit: 10, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path.match?(%r{\A/api/characters/[^/]+/duels})
end

# Criar, importar, validar, salvar e apagar deck: 60 por minuto por IP; ninguém monta deck
# tão rápido, e cada escrita pode ter centenas de linhas (GXP-110).
Rack::Attack.throttle("decks por IP", limit: 60, period: 1.minute) do |request|
  client_ip.call(request) if !request.get? && request.path.start_with?("/api/decks")
end

# Exportação dos dados da conta (LGPD): 10 por hora por IP; junta tudo do jogador.
Rack::Attack.throttle("exportação da conta por IP", limit: 10, period: 1.hour) do |request|
  client_ip.call(request) if request.get? && request.path == "/api/me/export"
end

# Token do tempo real: 30 por minuto por IP (um por página aberta com tempo real).
Rack::Attack.throttle("tempo real por IP", limit: 30, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path == "/api/realtime/token"
end

Rack::Attack.throttle("admin por IP", limit: 120, period: 1.minute) do |request|
  client_ip.call(request) if request.path.start_with?("/api/admin")
end

Rack::Attack.throttle("senha do admin por IP", limit: 5, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path == "/api/admin/confirmation"
end

bug_report = ->(request) { request.post? && request.path == "/api/bug_reports" }

Rack::Attack.throttle("reports por IP", limit: 10, period: 1.hour) do |request|
  client_ip.call(request) if bug_report.call(request)
end

Rack::Attack.throttle("reports sem login por IP", limit: 3, period: 1.hour) do |request|
  client_ip.call(request) if bug_report.call(request) && request.cookies["session_id"].blank?
end

writes = ->(request) { !request.get? && !request.head? && request.path.start_with?("/api/") }
account = ->(request) { request.cookies["session_id"].presence }
delete_account = ->(request) { request.delete? && request.path == "/api/me" }

Rack::Attack.throttle("escritas por IP", limit: 300, period: 1.minute) do |request|
  client_ip.call(request) if writes.call(request)
end

Rack::Attack.throttle("escritas por conta", limit: 240, period: 1.minute) do |request|
  account.call(request) if writes.call(request)
end

Rack::Attack.throttle("exclusão da conta por IP", limit: 5, period: 10.minutes) do |request|
  client_ip.call(request) if delete_account.call(request)
end

Rack::Attack.throttle("exclusão da conta por conta", limit: 5, period: 10.minutes) do |request|
  account.call(request) if delete_account.call(request)
end

Rack::Attack.throttle("reenvio de confirmação por conta", limit: 5, period: 1.hour) do |request|
  account.call(request) if request.post? && request.path == "/api/email_verification"
end

Rack::Attack.throttle("senha do admin por conta", limit: 5, period: 1.minute) do |request|
  account.call(request) if request.post? && request.path == "/api/admin/confirmation"
end

Rack::Attack.throttle("links do e-mail por IP", limit: 20, period: 1.hour) do |request|
  client_ip.call(request) if (request.patch? || request.put?) && %w[/api/password /api/email_verification].include?(request.path)
end

Rack::Attack.throttle("receitas por IP", limit: 10, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path.match?(%r{\A/api/characters/[^/]+/recipe})
end

ActiveSupport::Notifications.subscribe("throttle.rack_attack") do |_name, _start, _finish, _id, payload|
  request = payload[:request]
  Rails.logger.warn("Limite estourado (#{request.env["rack.attack.matched"]}): #{request.request_method} #{request.path}")
end

Rack::Attack.throttled_responder = ->(_request) { ErrorResponse.rack(429) }
