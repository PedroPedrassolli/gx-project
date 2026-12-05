require "active_support/core_ext/integer/time"

Rails.application.configure do
  config.enable_reloading = false

  config.eager_load = true

  config.consider_all_requests_local = false

  config.public_file_server.headers = { "cache-control" => "public, max-age=#{1.year.to_i}" }

  config.assume_ssl = true

  config.force_ssl = true
  config.ssl_options = { redirect: { exclude: ->(request) { request.path.start_with?("/up") } } }

  config.log_tags = [ :request_id ]
  config.logger   = ActiveSupport::TaggedLogging.logger(STDOUT)

  config.log_level = ENV.fetch("RAILS_LOG_LEVEL", "info")

  config.silence_healthcheck_path = "/up"

  config.active_support.report_deprecations = false

  config.action_mailer.delivery_method = :smtp
  config.action_mailer.perform_deliveries = ENV["BREVO_SMTP_KEY"].present?
  config.action_mailer.smtp_settings = {
    address: "smtp-relay.brevo.com", port: 587, authentication: :login, enable_starttls_auto: true,
    open_timeout: 5, read_timeout: 10,
    user_name: ENV["BREVO_SMTP_LOGIN"], password: ENV["BREVO_SMTP_KEY"]
  }

  config.cache_store = :solid_cache_store

  config.active_record.dump_schema_after_migration = false

  config.active_record.attributes_for_inspect = [ :id ]
end
