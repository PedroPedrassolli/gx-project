module Supabase
  class Lockdown
    API_ROLES = %w[anon authenticated].freeze

    def initialize(connection = ActiveRecord::Base.connection, roles: API_ROLES)
      @connection = connection
      @roles = roles
    end

    def call
      opened = open_tables
      opened.each do |table|
        @connection.execute("ALTER TABLE #{@connection.quote_table_name(table)} ENABLE ROW LEVEL SECURITY")
      end
      revoke_privileges
      opened
    end

    def open_tables
      @connection.select_values(<<~SQL)
        SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity
        ORDER BY c.relname
      SQL
    end

    private

    def revoke_privileges
      roles = existing_roles
      return if roles.empty?

      names = roles.map { |role| @connection.quote_column_name(role) }.join(", ")
      %w[TABLES SEQUENCES].each do |kind|
        @connection.execute("REVOKE ALL ON ALL #{kind} IN SCHEMA public FROM #{names}")
        @connection.execute("ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON #{kind} FROM #{names}")
      end
    end

    def existing_roles
      list = @roles.map { |role| @connection.quote(role) }.join(", ")
      @connection.select_values("SELECT rolname FROM pg_roles WHERE rolname IN (#{list}) ORDER BY rolname")
    end
  end
end
