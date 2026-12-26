threads_count = ENV.fetch("RAILS_MAX_THREADS", 3)
threads threads_count, threads_count

port ENV.fetch("PORT", 3000)

http_content_length_limit 262_144

plugin :tmp_restart

raise_exception_on_sigterm false

pidfile ENV["PIDFILE"] if ENV["PIDFILE"]

after_booted { Thread.new { Catalog::Snapshot.warm_up } } if ENV["RAILS_ENV"] == "production"
