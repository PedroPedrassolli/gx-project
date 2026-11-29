module Accounts
  module CommonPasswords
    FILE = Rails.root.join("config/senhas-comuns.txt")

    module_function

    def include?(password) = list.include?(password.to_s.downcase)

    def list = @list ||= FILE.each_line(chomp: true).reject { |line| line.empty? || line.start_with?("#") }.to_set
  end
end
