login = ->(request) { request.post? && request.path == "/api/session" }

client_ip = ->(request) { request.get_header("HTTP_X_REAL_IP").presence || request.ip }
sign_up = ->(request) { request.post? && request.path == "/api/registrations" }

account = ->(request) { ActionDispatch::Request.new(request.env).cookie_jar.signed[:session_id] }

email = lambda do |request|
  ActionDispatch::Request.new(request.env).params["email"].to_s.strip.downcase.presence
rescue ActionController::BadRequest, ActionDispatch::Http::Parameters::ParseError, Rack::BadRequest
  nil
end

Rack::Attack.throttle("login por e-mail", limit: 5, period: 1.minute) do |request|
  email.call(request) if login.call(request)
end

Rack::Attack.throttle("login por IP", limit: 30, period: 1.minute) do |request|
  client_ip.call(request) if login.call(request)
end

Rack::Attack.throttle("cadastro por IP", limit: 10, period: 1.hour) do |request|
  client_ip.call(request) if sign_up.call(request)
end

password_reset = ->(request) { request.post? && request.path == "/api/password" }

Rack::Attack.throttle("troca de senha por e-mail", limit: 5, period: 1.hour) do |request|
  email.call(request) if password_reset.call(request)
end

Rack::Attack.throttle("troca de senha por IP", limit: 20, period: 1.hour) do |request|
  client_ip.call(request) if password_reset.call(request)
end

Rack::Attack.throttle("reenvio de confirmação por IP", limit: 5, period: 1.hour) do |request|
  client_ip.call(request) if request.post? && request.path == "/api/email_verification"
end

Rack::Attack.throttle("medidas de desempenho por IP", limit: 60, period: 10.minutes) do |request|
  client_ip.call(request) if request.post? && request.path == "/api/vitals"
end

match_path = %r{\A/api/matches/\d+}
reads = ->(request) { request.get? || request.head? }

Rack::Attack.throttle("códigos da loja por IP", limit: 10, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path == "/api/shop/codes"
end

Rack::Attack.throttle("loja por IP", limit: 60, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path.start_with?("/api/shop")
end

Rack::Attack.throttle("salas por IP", limit: 60, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path.start_with?("/api/rooms")
end

Rack::Attack.throttle("jogadas por IP", limit: 240, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path.match?(match_path)
end

Rack::Attack.throttle("mesa por IP", limit: 240, period: 1.minute) do |request|
  client_ip.call(request) if reads.call(request) && request.path.match?(match_path)
end

Rack::Attack.throttle("duelos contra personagem por IP", limit: 10, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path.match?(%r{\A/api/characters/[^/]+/duels})
end

Rack::Attack.throttle("decks por IP", limit: 60, period: 1.minute) do |request|
  client_ip.call(request) if !request.get? && request.path.start_with?("/api/decks")
end

Rack::Attack.throttle("montagem de deck por IP", limit: 20, period: 1.minute) do |request|
  client_ip.call(request) if request.post? && request.path == "/api/decks/build"
end

Rack::Attack.throttle("exportação da conta por IP", limit: 10, period: 1.hour) do |request|
  client_ip.call(request) if reads.call(request) && request.path == "/api/me/export"
end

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
  client_ip.call(request) if bug_report.call(request) && account.call(request).nil?
end

writes = ->(request) { !reads.call(request) && request.path.start_with?("/api/") }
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
