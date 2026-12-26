ARG RUBY_VERSION=4.0

FROM ruby:${RUBY_VERSION}-slim AS engine
RUN apt-get update -qq \
  && apt-get install -y --no-install-recommends g++ ninja-build python3-pip \
  && pip3 install --no-cache-dir --break-system-packages meson==1.12.1 \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY bin/build-engine bin/
COPY ext/engine ext/engine
COPY vendor/engine/ygopro-core vendor/engine/ygopro-core
RUN bin/build-engine

FROM ruby:${RUBY_VERSION}-slim AS build
ENV BUNDLE_WITHOUT="development:test"
RUN apt-get update -qq \
  && apt-get install -y --no-install-recommends build-essential libyaml-dev \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY Gemfile Gemfile.lock ./
RUN bundle install --jobs 4 \
  && rm -rf /usr/local/bundle/cache \
  && find /usr/local/bundle -name "*.o" -delete
COPY . .
RUN rm -rf vendor/engine/ygopro-core \
  && bin/prune-scripts \
  && bundle exec bootsnap precompile --gemfile app/ lib/

FROM ruby:${RUBY_VERSION}-slim
RUN apt-get update -qq \
  && apt-get install -y --no-install-recommends libjemalloc2 \
  && ln -s "/usr/lib/$(uname -m)-linux-gnu/libjemalloc.so.2" /usr/local/lib/libjemalloc.so \
  && rm -rf /var/lib/apt/lists/* /var/cache/apt/archives
ENV RAILS_ENV=production \
    BUNDLE_WITHOUT="development:test" \
    RAILS_LOG_LEVEL=info \
    BOOTSNAP_READONLY=true \
    LD_PRELOAD=/usr/local/lib/libjemalloc.so \
    RUBY_THREAD_TIMESLICE=10 \
    PORT=80
WORKDIR /app
COPY --from=build /usr/local/bundle /usr/local/bundle
COPY --from=build /app /app
COPY --from=engine /app/vendor/engine/build/libocgcore.so vendor/engine/build/

EXPOSE 80
CMD ["bundle", "exec", "puma", "-C", "config/puma.rb"]
