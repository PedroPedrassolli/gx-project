require "net/http"

module BugReports
  class Slack
    HOST = "hooks.slack.com".freeze
    TIMEOUT = 3

    def self.notify(report)
      uri = webhook
      return unless uri

      Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: TIMEOUT, read_timeout: TIMEOUT, write_timeout: TIMEOUT) do |http|
        response = http.post(uri.path, { text: text(report) }.to_json, "Content-Type" => "application/json")
        Rails.logger.warn("O aviso do report #{report.id} no Slack voltou #{response.code}.") unless response.is_a?(Net::HTTPSuccess)
      end
    rescue StandardError => error
      Rails.logger.warn("O aviso do report #{report.id} no Slack falhou (#{error.class}).")
    end

    def self.webhook
      uri = URI(ENV["SLACK_WEBHOOK_URL"].to_s)
      uri if uri.is_a?(URI::HTTPS) && uri.host == HOST
    rescue URI::InvalidURIError
      nil
    end

    def self.text(report)
      lines = [ "*Report nº #{report.id}*: #{BugReport::REASONS[report.reason]}" ]
      lines << "Carta: #{escape(report.card.name)}" if report.card
      lines << "Tela: #{escape(report.context["route"])}" if report.context["route"]
      lines << "<#{Rails.configuration.x.app_url}/admin/reports/#{report.id}|Abrir no admin>"
      lines.join("\n")
    end

    def self.escape(text) = text.gsub("&", "&amp;").gsub("<", "&lt;").gsub(">", "&gt;")
  end
end
