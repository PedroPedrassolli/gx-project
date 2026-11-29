module Supabase
  class Size
    def initialize(connection = ActiveRecord::Base.connection)
      @connection = connection
    end

    def report
      total = @connection.select_value("SELECT pg_size_pretty(pg_database_size(current_database()))")
      tables = @connection.select_rows(<<~SQL)
        SELECT c.relname, pg_size_pretty(pg_total_relation_size(c.oid))
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r'
        ORDER BY pg_total_relation_size(c.oid) DESC
        LIMIT 5
      SQL
      "Banco com #{total}. Maiores tabelas: #{tables.map { |name, size| "#{name} (#{size})" }.join(', ')}."
    end
  end
end
