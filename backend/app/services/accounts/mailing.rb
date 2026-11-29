module Accounts
  # Envia o e-mail na hora: a Vercel não tem fila de jobs (ADR 0008). Se o envio falhar,
  # registra no log e devolve false; a pessoa pode pedir de novo.
  module Mailing
    DAILY_LIMIT = 250

    module_function

    def deliver(message)
      return false unless within_daily_limit?

      message.deliver_now
      true
    rescue StandardError => error
      Rails.logger.error("E-mail não enviado: #{error.class}: #{without_addresses(error.message)}")
      false
    end

    def within_daily_limit?
      sent = Rails.cache.increment("e-mails-enviados:#{Time.current.utc.to_date.iso8601}", 1, expires_in: 2.days)
      return true if sent.nil? || sent <= DAILY_LIMIT

      Rails.logger.error("E-mail não enviado: o teto de #{DAILY_LIMIT} por dia acabou.")
      false
    end

    def without_addresses(text) = text.gsub(/[^\s<>"']+@[^\s<>"']+/, "[e-mail]")
  end
end
