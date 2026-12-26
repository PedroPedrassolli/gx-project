require_relative "boot"

require "rails"
require "active_model/railtie"
require "active_record/railtie"
require "action_controller/railtie"
require "action_view/railtie"
require "action_mailer/railtie"
require "active_job/railtie"
require "rails/test_unit/railtie"

Bundler.require(*Rails.groups)

module Backend
  class Application < Rails::Application
    config.load_defaults 8.1

    config.autoload_lib(ignore: %w[assets tasks])

    config.time_zone = "Brasilia"
    config.x.app_url = ENV.fetch("APP_URL", "https://duel-project.cloud.run")
    config.i18n.default_locale = :"pt-BR"
    config.i18n.fallbacks = [ :en ]

    config.api_only = true

    config.session_store :cookie_store, key: "_gx_session", same_site: :lax, secure: Rails.env.production?
    config.middleware.use ActionDispatch::Cookies
    config.middleware.use config.session_store, config.session_options

    config.action_dispatch.ip_spoofing_check = false

    config.exceptions_app = ->(env) { ErrorResponse.call(env) }

    config.action_dispatch.default_headers = {
      "Content-Security-Policy" => "default-src 'none'; frame-ancestors 'none'",
      "Cross-Origin-Opener-Policy" => "same-origin",
      "Permissions-Policy" => "camera=(), microphone=(), geolocation=(), browsing-topics=()",
      "Referrer-Policy" => "strict-origin-when-cross-origin",
      "X-Content-Type-Options" => "nosniff",
      "X-Frame-Options" => "DENY",
      "X-Permitted-Cross-Domain-Policies" => "none"
    }
  end
end
