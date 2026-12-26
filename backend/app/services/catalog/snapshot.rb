module Catalog
  class Snapshot
    CHECK_EVERY = 30.seconds
    REVISION = "https://yugipedia.com/index.php?oldid=%d".freeze
    PAGE = "https://yugipedia.com/index.php?curid=%d".freeze
    SORTS = { "name" => :name, "atk" => :atk, "def" => :def, "level" => :level, "type" => :card_type }.freeze
    RARITY_ORDER = %w[ultra_rare super_rare rare common].freeze
    COLUMNS = %i[id engine_code name name_pt era card_type property card_attribute race monster_types level scale attack defense
                 image_code passcode name_in_game text text_pt text_pt_unofficial pendulum_text pendulum_text_pt
                 source_revision source_page].freeze
    LOCK = Mutex.new

    attr_reader :version, :stamp, :packs, :banlists, :codes

    def self.current(upcoming: NewEras.open?, dm: DmEra.open?)
      LOCK.synchronize do
        @current ||= {}
        shown = [ upcoming, dm ]
        snapshot = @current[shown]
        next snapshot if snapshot&.checked_recently?

        stamp = self.stamp
        next snapshot.checked! if snapshot&.stamp == stamp

        @current[shown] = new(stamp, upcoming:, dm:)
      end
    end

    def self.reset! = @current = nil

    def self.stamp
      ApplicationRecord.connection.select_rows(<<~SQL).first
        SELECT (SELECT max(updated_at) FROM cards), (SELECT max(updated_at) FROM packs),
               (SELECT max(updated_at) FROM pack_cards), (SELECT max(updated_at) FROM banlist_entries),
               (SELECT count(*) FROM pack_cards), (SELECT count(*) FROM banlist_entries)
      SQL
    end

    def self.warm_up
      Rails.application.executor.wrap { current }
    rescue StandardError => error
      Rails.logger.warn("O catálogo não aqueceu: #{error.class}: #{error.message}")
    end

    def initialize(stamp, upcoming:, dm:)
      @stamp = stamp
      @dm = dm
      @shown = { upcoming: [ false, upcoming ] }
      @checked_at = Time.current
      @pack_cards = PackCard.on_shelf(dm).joins(:card, :pack).merge(Pack.on_shelf(dm)).where(cards: @shown, packs: @shown).pluck(:card_id, :pack_id, :rarity).group_by(&:first)
      @statuses = default_banlist_statuses
      index_cards(card_rows)
      @used_covers = Set.new
      @packs = Pack.where(@shown).on_shelf(dm).order(:position, :id).map { |pack| pack_row(pack) }
      @banlists = Banlist.order(:id).includes(:entries).map { |banlist| banlist_row(banlist) }
      @version = Digest::SHA256.hexdigest(JSON.generate([ @cards, @extras, @packs, @banlists ]))[0, 16]
    end

    def checked_recently? = @checked_at > CHECK_EVERY.ago

    def checked!
      @checked_at = Time.current
      self
    end

    def search(filters)
      filters = filters.merge(q: plain(filters[:q])) if filters[:q].present?
      rows = @cards.select { |card| match?(card, filters) }
      if (pack = integer(filters[:pack]))
        rarities = pack_rarities(pack)
        rows = rows.filter_map { |card| rarities[card[:id]] && card.merge(rarity: rarities[card[:id]]) }
      end
      sort(rows, filters[:sort], filters[:order])
    end

    def card(id)
      id = integer(id)
      @by_id[id]&.merge(@extras[id])
    end

    def details(era = nil) = era ? @extras.select { |id, _extra| @by_id[id][:era] == era } : @extras

    private

    def default_banlist_statuses
      BanlistEntry.joins(:banlist).where(banlists: { name: Importer::DEFAULT_BANLIST }).pluck(:card_id, :status).to_h
    end

    def card_rows = Card.where(@shown).order(:name, :id).pluck(*COLUMNS).map { |values| COLUMNS.zip(values).to_h }

    def index_cards(rows)
      @cards = rows.map { |card| summary(card) }
      @names = rows.to_h { |card| [ card[:id], plain(card.values_at(:name, :name_pt, :name_in_game).compact.join(" | ")) ] }
      @by_id = @cards.index_by { |card| card[:id] }
      @codes = @cards.to_set { |card| card[:code] }
      @extras = rows.to_h { |card| [ card[:id], extra(card) ] }
    end

    def summary(card)
      { id: card[:id], code: card[:engine_code], name: card[:name], name_pt: card[:name_pt],
        era: era(card[:era]), card_type: card[:card_type],
        property: card[:property], attribute: card[:card_attribute], race: card[:race], monster_types: card[:monster_types].presence,
        level: card[:level], scale: card[:scale], atk: card[:attack], def: card[:defense], banlist: @statuses[card[:id]], image: card[:image_code] }.compact
    end

    def era(stored) = (DmEra.shown(stored, @dm) if @shown[:upcoming].last)

    def extra(card)
      packs = @pack_cards.fetch(card[:id], []).map { |_card, pack_id, rarity| { id: pack_id, rarity: } }
      { passcode: card[:passcode], name_in_game: card[:name_in_game], text: card[:text], text_pt: card[:text_pt],
        text_pt_unofficial: (true if card[:text_pt_unofficial]), pendulum_text: card[:pendulum_text],
        pendulum_text_pt: card[:pendulum_text_pt], packs: packs.presence, source: source(card) }.compact
    end

    def source(card) = card[:source_page] ? format(PAGE, card[:source_page]) : format(REVISION, card[:source_revision])

    def pack_row(pack)
      cover = dm_cover(pack) || cover(pack.id)
      { id: pack.id, name: pack.title, era: era(pack.era), position: pack.position, price: pack.price, cards_per_pack: pack.cards_per_pack,
        card_count: pack_rarities(pack.id).size, cover:, cover_image: cover && @by_id[cover][:image],
        card_ids: pack_rarities(pack.id).keys.sort }.compact
    end

    def dm_cover(pack)
      choice = pack_rarities(pack.id).keys.find { |card_id| @by_id[card_id][:code] == pack.dm_cover } if @dm && pack.dm_cover
      @used_covers << choice if choice
      choice
    end

    def cover(pack_id)
      ranked = pack_rarities(pack_id).filter_map { |card_id, rarity|
        card = @by_id[card_id]
        [ RARITY_ORDER.index(rarity), -(card[:atk] || -1), card_id ] if card&.dig(:image)
      }.sort.map(&:last)
      choice = ranked.find { |card_id| !@used_covers.include?(card_id) } || ranked.first
      @used_covers << choice if choice
      choice
    end

    def banlist_row(banlist)
      entries = banlist.entries.select { |entry| @by_id.key?(entry.card_id) }
      { id: banlist.id, name: banlist.name, entries: entries.map { |entry| { card_id: entry.card_id, status: entry.status } } }
    end

    def pack_rarities(pack_id)
      @pack_rarities ||= @pack_cards.values.flatten(1).group_by { |_card, pack, _rarity| pack }
                                    .transform_values { |items| items.to_h { |card, _pack, rarity| [ card, rarity ] } }
      @pack_rarities.fetch(pack_id, {})
    end

    def match?(card, filters)
      text_match?(card, filters[:q]) && fields_match?(card, filters) && monster_type_match?(card, filters[:monster_type]) &&
        level_match?(card, filters[:level]) && stats_match?(card, filters)
    end

    def fields_match?(card, filters)
      same?(card[:card_type], filters[:card_type]) && same?(card[:property], filters[:property]) &&
        same?(card[:attribute], filters[:attribute]) && same?(card[:race], filters[:race])
    end

    def monster_type_match?(card, wanted) = wanted.blank? || card[:monster_types].to_a.any? { |type| same?(type, wanted) }

    def level_match?(card, wanted) = wanted.blank? || card[:level] == integer(wanted)

    def stats_match?(card, filters)
      within?(card[:atk], filters[:atk_min], filters[:atk_max]) && within?(card[:def], filters[:def_min], filters[:def_max])
    end

    def text_match?(card, query) = query.blank? || @names[card[:id]].include?(query)

    def plain(text) = text.unicode_normalize(:nfd).gsub(/\p{Mn}/, "").downcase

    def same?(value, wanted) = wanted.blank? || value.to_s.casecmp?(wanted.to_s)

    def within?(value, min, max)
      return true if min.blank? && max.blank?

      !value.nil? && value >= (integer(min) || 0) && value <= (integer(max) || Float::INFINITY)
    end

    def integer(value) = Integer(value.to_s, 10, exception: false)

    def sort(rows, field, order)
      key = SORTS.fetch(field.to_s, :name)
      direction = order.to_s == "desc" ? -1 : 1
      with_value, without = rows.partition { |card| card[key] }
      with_value.sort { |a, b| ((a[key] <=> b[key]) * direction).nonzero? || a[:name] <=> b[:name] } + without
    end
  end
end
