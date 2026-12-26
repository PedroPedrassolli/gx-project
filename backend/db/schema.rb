# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_26_180000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "admin_actions", force: :cascade do |t|
    t.bigint "admin_id"
    t.bigint "user_id"
    t.bigint "match_id"
    t.string "kind", null: false
    t.text "reason", null: false
    t.jsonb "before", default: {}, null: false
    t.jsonb "after", default: {}, null: false
    t.datetime "created_at", null: false
    t.bigint "bug_report_id"
    t.index ["admin_id"], name: "index_admin_actions_on_admin_id"
    t.index ["bug_report_id"], name: "index_admin_actions_on_bug_report_id"
    t.index ["kind", "created_at"], name: "index_admin_actions_on_kind_and_created_at"
    t.index ["match_id"], name: "index_admin_actions_on_match_id"
    t.index ["user_id"], name: "index_admin_actions_on_user_id"
    t.check_constraint "kind::text = ANY (ARRAY['promote'::character varying::text, 'demote'::character varying::text, 'ban'::character varying::text, 'unban'::character varying::text, 'adjust_dp'::character varying::text, 'end_match'::character varying::text, 'setting'::character varying::text, 'bug_report'::character varying::text])", name: "admin_actions_kind_check"
  end

  create_table "banlist_entries", force: :cascade do |t|
    t.bigint "banlist_id", null: false
    t.bigint "card_id", null: false
    t.string "status", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["banlist_id", "card_id"], name: "index_banlist_entries_on_banlist_id_and_card_id", unique: true
    t.index ["card_id"], name: "index_banlist_entries_on_card_id"
  end

  create_table "banlists", force: :cascade do |t|
    t.string "name", null: false
    t.integer "source_revision"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["name"], name: "index_banlists_on_name", unique: true
  end

  create_table "bug_reports", force: :cascade do |t|
    t.bigint "user_id"
    t.bigint "card_id"
    t.bigint "match_id"
    t.string "reason", null: false
    t.text "note", default: "", null: false
    t.jsonb "context", default: {}, null: false
    t.string "user_agent", default: "", null: false
    t.string "request_id", default: "", null: false
    t.string "state", default: "new", null: false
    t.text "admin_note", default: "", null: false
    t.datetime "closed_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["card_id"], name: "index_bug_reports_on_card_id"
    t.index ["match_id"], name: "index_bug_reports_on_match_id"
    t.index ["state", "closed_at"], name: "index_bug_reports_on_state_and_closed_at"
    t.index ["user_id", "created_at"], name: "index_bug_reports_on_user_id_and_created_at"
    t.check_constraint "reason::text = ANY (ARRAY['card_rules'::character varying::text, 'card_text'::character varying::text, 'card_image'::character varying::text, 'screen'::character varying::text, 'error'::character varying::text, 'duel'::character varying::text, 'other'::character varying::text])", name: "bug_reports_reason_check"
    t.check_constraint "state::text = ANY (ARRAY['new'::character varying::text, 'seen'::character varying::text, 'resolved'::character varying::text, 'discarded'::character varying::text])", name: "bug_reports_state_check"
  end

  create_table "card_conversions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "key", null: false
    t.integer "amount", null: false
    t.jsonb "spent", null: false
    t.bigint "seed", null: false
    t.bigint "card_id", null: false
    t.boolean "new_card", null: false
    t.datetime "created_at", null: false
    t.index ["card_id"], name: "index_card_conversions_on_card_id"
    t.index ["user_id", "key"], name: "index_card_conversions_on_user_id_and_key", unique: true
  end

  create_table "cards", force: :cascade do |t|
    t.integer "engine_code", null: false
    t.integer "passcode"
    t.integer "internal_number"
    t.string "name", null: false
    t.string "name_in_game"
    t.integer "source_revision"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "name_pt"
    t.string "card_type"
    t.string "property"
    t.string "card_attribute"
    t.string "race"
    t.string "monster_types", default: [], null: false, array: true
    t.integer "level"
    t.integer "attack"
    t.integer "defense"
    t.text "text"
    t.text "text_pt"
    t.integer "image_code"
    t.boolean "text_pt_unofficial", default: false, null: false
    t.boolean "upcoming", default: false, null: false
    t.string "era", default: "gx", null: false
    t.integer "scale"
    t.text "pendulum_text"
    t.text "pendulum_text_pt"
    t.integer "source_page"
    t.index ["engine_code"], name: "index_cards_on_engine_code", unique: true
    t.index ["name"], name: "index_cards_on_name"
    t.check_constraint "era::text = ANY (ARRAY['dm'::character varying, 'gx'::character varying, '5ds'::character varying, 'zexal'::character varying, 'arcv'::character varying]::text[])", name: "cards_era_check"
  end

  create_table "character_unlocks", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "character", null: false
    t.datetime "created_at", null: false
    t.index ["user_id", "character"], name: "index_character_unlocks_on_user_id_and_character", unique: true
  end

  create_table "character_wins", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "character", null: false
    t.integer "wins", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "character"], name: "index_character_wins_on_user_id_and_character", unique: true
  end

  create_table "code_unlocks", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "code", null: false
    t.datetime "created_at", null: false
    t.index ["user_id", "code"], name: "index_code_unlocks_on_user_id_and_code", unique: true
  end

  create_table "collection_cards", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "card_id", null: false
    t.integer "quantity", null: false
    t.datetime "obtained_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.datetime "seen_at"
    t.index ["card_id"], name: "index_collection_cards_on_card_id"
    t.index ["user_id", "card_id"], name: "index_collection_cards_on_user_id_and_card_id", unique: true
  end

  create_table "converter_group_cards", force: :cascade do |t|
    t.bigint "converter_group_id", null: false
    t.bigint "card_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["card_id"], name: "index_converter_group_cards_on_card_id"
    t.index ["converter_group_id", "card_id"], name: "index_converter_group_cards_on_converter_group_id_and_card_id", unique: true
  end

  create_table "converter_groups", force: :cascade do |t|
    t.integer "amount", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["amount"], name: "index_converter_groups_on_amount", unique: true
  end

  create_table "deck_cards", force: :cascade do |t|
    t.bigint "deck_id", null: false
    t.bigint "card_id", null: false
    t.string "section", null: false
    t.integer "quantity", null: false
    t.boolean "destiny", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["card_id"], name: "index_deck_cards_on_card_id"
    t.index ["deck_id", "card_id", "section"], name: "index_deck_cards_on_deck_id_and_card_id_and_section", unique: true
    t.check_constraint "section::text = ANY (ARRAY['main'::character varying::text, 'extra'::character varying::text])", name: "deck_cards_section_check"
  end

  create_table "decks", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "name", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "sleeve", default: "original", null: false
    t.datetime "last_used_at"
    t.index ["user_id"], name: "index_decks_on_user_id"
  end

  create_table "dp_transactions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "reason", null: false
    t.integer "amount", null: false
    t.integer "balance_after", null: false
    t.string "ref_type"
    t.bigint "ref_id"
    t.string "key", null: false
    t.text "note"
    t.datetime "created_at", null: false
    t.index ["ref_type", "ref_id"], name: "index_dp_transactions_on_ref"
    t.index ["user_id", "id"], name: "index_dp_transactions_on_user_id_and_id"
    t.index ["user_id", "key"], name: "index_dp_transactions_on_user_id_and_key", unique: true
  end

  create_table "game_settings", force: :cascade do |t|
    t.string "key", null: false
    t.jsonb "value", null: false
    t.integer "version", default: 1, null: false
    t.bigint "updated_by_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["key"], name: "index_game_settings_on_key", unique: true
    t.index ["updated_by_id"], name: "index_game_settings_on_updated_by_id"
  end

  create_table "match_players", force: :cascade do |t|
    t.bigint "match_id", null: false
    t.bigint "user_id"
    t.integer "team", null: false
    t.integer "seat", null: false
    t.jsonb "deck", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "emote"
    t.datetime "emote_at"
    t.jsonb "rewards"
    t.boolean "mission_win", default: false, null: false
    t.string "character"
    t.string "chain_mode", default: "auto", null: false
    t.boolean "self_chain", default: false, null: false
    t.boolean "choose_order", default: false, null: false
    t.index ["match_id", "team"], name: "index_match_players_on_match_id_and_team", unique: true
    t.index ["user_id"], name: "index_match_players_on_user_id"
    t.check_constraint "chain_mode::text = ANY (ARRAY['auto'::character varying::text, 'always'::character varying::text, 'never'::character varying::text])", name: "match_players_chain_mode_check"
  end

  create_table "match_responses", force: :cascade do |t|
    t.bigint "match_id", null: false
    t.integer "seq", null: false
    t.integer "team", null: false
    t.binary "bytes", null: false
    t.datetime "created_at", null: false
    t.index ["match_id", "seq"], name: "index_match_responses_on_match_id_and_seq", unique: true
  end

  create_table "matches", force: :cascade do |t|
    t.bigint "room_id"
    t.string "mode", default: "1x1", null: false
    t.boolean "banlist", null: false
    t.boolean "destiny_draw", null: false
    t.bigint "seed", null: false, array: true
    t.string "status", default: "dueling", null: false
    t.integer "winner_team"
    t.datetime "started_at", null: false
    t.datetime "finished_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "turn", default: 0, null: false
    t.integer "turn_team", default: 0, null: false
    t.integer "phase", default: 0, null: false
    t.jsonb "prompt"
    t.integer "prompt_team"
    t.jsonb "events", default: [], null: false
    t.integer "events_count", default: 0, null: false
    t.jsonb "chain", default: [], null: false
    t.datetime "prompt_at"
    t.datetime "deadline_at"
    t.integer "turn_time_left", default: 300, null: false
    t.string "finish_reason"
    t.integer "decision_seconds", default: 90
    t.integer "duel_minutes", default: 60
    t.integer "win_reason"
    t.jsonb "stats"
    t.jsonb "frames", default: [], null: false
    t.jsonb "hints", default: [], null: false
    t.boolean "pendulum", default: false, null: false
    t.index ["room_id"], name: "index_matches_on_room_id"
    t.check_constraint "decision_seconds = ANY (ARRAY[30, 60, 90, 180])", name: "matches_decision_seconds_check"
    t.check_constraint "duel_minutes = ANY (ARRAY[20, 40, 60, 90])", name: "matches_duel_minutes_check"
    t.check_constraint "status::text = ANY (ARRAY['dueling'::character varying::text, 'finished'::character varying::text])", name: "matches_status_check"
  end

  create_table "mission_completions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "mission", null: false
    t.string "period", null: false
    t.bigint "card_id"
    t.bigint "match_id"
    t.datetime "created_at", null: false
    t.index ["card_id"], name: "index_mission_completions_on_card_id"
    t.index ["match_id"], name: "index_mission_completions_on_match_id"
    t.index ["user_id", "mission", "period"], name: "index_mission_completions_on_user_id_and_mission_and_period", unique: true
  end

  create_table "pack_cards", force: :cascade do |t|
    t.bigint "pack_id", null: false
    t.bigint "card_id", null: false
    t.string "rarity", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.boolean "dm_era"
    t.index ["card_id"], name: "index_pack_cards_on_card_id"
    t.index ["pack_id", "card_id"], name: "index_pack_cards_on_pack_id_and_card_id", unique: true
  end

  create_table "pack_openings", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "pack_id", null: false
    t.string "purchase_key", null: false
    t.integer "position", null: false
    t.bigint "seed", null: false
    t.jsonb "cards", null: false
    t.datetime "created_at", null: false
    t.index ["pack_id"], name: "index_pack_openings_on_pack_id"
    t.index ["user_id", "purchase_key", "position"], name: "index_pack_openings_on_user_id_and_purchase_key_and_position", unique: true
  end

  create_table "packs", force: :cascade do |t|
    t.string "name", null: false
    t.integer "position", null: false
    t.integer "price", null: false
    t.integer "cards_per_pack", null: false
    t.jsonb "availability", default: {}, null: false
    t.integer "source_revision"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.boolean "upcoming", default: false, null: false
    t.string "era", default: "gx", null: false
    t.boolean "dm_era"
    t.integer "dm_cover"
    t.jsonb "dm_sources", default: [], null: false
    t.integer "cover_code"
    t.jsonb "sources", default: [], null: false
    t.index ["name"], name: "index_packs_on_name", unique: true
    t.check_constraint "era::text = ANY (ARRAY['dm'::character varying, 'gx'::character varying, '5ds'::character varying, 'zexal'::character varying, 'arcv'::character varying]::text[])", name: "packs_era_check"
  end

  create_table "player_records", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.integer "player_wins", default: 0, null: false
    t.integer "player_losses", default: 0, null: false
    t.integer "player_draws", default: 0, null: false
    t.integer "character_wins", default: 0, null: false
    t.integer "character_losses", default: 0, null: false
    t.integer "character_draws", default: 0, null: false
    t.integer "surrenders", default: 0, null: false
    t.integer "streak", default: 0, null: false
    t.integer "best_streak", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "mission_wins", default: 0, null: false
    t.integer "mission_streak", default: 0, null: false
    t.jsonb "mission_counts", default: {}, null: false
    t.index ["user_id"], name: "index_player_records_on_user_id", unique: true
    t.check_constraint "mission_streak >= 0", name: "player_records_mission_streak_check"
    t.check_constraint "mission_wins >= 0", name: "player_records_mission_wins_check"
  end

  create_table "room_players", force: :cascade do |t|
    t.bigint "room_id", null: false
    t.bigint "user_id", null: false
    t.bigint "deck_id"
    t.integer "seat", null: false
    t.boolean "ready", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["deck_id"], name: "index_room_players_on_deck_id"
    t.index ["room_id", "seat"], name: "index_room_players_on_room_id_and_seat", unique: true
    t.index ["user_id"], name: "index_room_players_on_user_id", unique: true
  end

  create_table "rooms", force: :cascade do |t|
    t.string "code", limit: 6, null: false
    t.bigint "owner_id", null: false
    t.boolean "public", default: true, null: false
    t.string "mode", default: "1x1", null: false
    t.boolean "banlist", default: true, null: false
    t.boolean "destiny_draw", default: true, null: false
    t.string "status", default: "waiting", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "decision_seconds", default: 90
    t.integer "duel_minutes", default: 60
    t.jsonb "hands", default: {}, null: false
    t.jsonb "last_hands"
    t.integer "chooser_seat"
    t.string "max_era"
    t.index ["code"], name: "index_rooms_on_code", unique: true
    t.index ["owner_id"], name: "index_rooms_on_owner_id"
    t.index ["status", "public", "updated_at"], name: "index_rooms_on_status_and_public_and_updated_at"
    t.check_constraint "decision_seconds = ANY (ARRAY[30, 60, 90, 180])", name: "rooms_decision_seconds_check"
    t.check_constraint "duel_minutes = ANY (ARRAY[20, 40, 60, 90])", name: "rooms_duel_minutes_check"
    t.check_constraint "max_era::text = ANY (ARRAY['dm'::character varying, 'gx'::character varying, '5ds'::character varying, 'zexal'::character varying, 'arcv'::character varying]::text[])", name: "rooms_max_era_check"
    t.check_constraint "mode::text = '1x1'::text", name: "rooms_mode_check"
    t.check_constraint "status::text = ANY (ARRAY['waiting'::character varying::text, 'dueling'::character varying::text])", name: "rooms_status_check"
  end

  create_table "sessions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.datetime "confirmed_at"
    t.index ["user_id"], name: "index_sessions_on_user_id"
  end

  create_table "solid_cache_entries", force: :cascade do |t|
    t.binary "key", null: false
    t.binary "value", null: false
    t.datetime "created_at", null: false
    t.bigint "key_hash", null: false
    t.integer "byte_size", null: false
    t.index ["byte_size"], name: "index_solid_cache_entries_on_byte_size"
    t.index ["key_hash", "byte_size"], name: "index_solid_cache_entries_on_key_hash_and_byte_size"
    t.index ["key_hash"], name: "index_solid_cache_entries_on_key_hash", unique: true
  end

  create_table "starter_deck_receipts", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "era", null: false
    t.datetime "created_at", null: false
    t.index ["user_id", "era"], name: "index_starter_deck_receipts_on_user_id_and_era", unique: true
    t.check_constraint "era::text = ANY (ARRAY['dm'::character varying, 'gx'::character varying, '5ds'::character varying, 'zexal'::character varying, 'arcv'::character varying]::text[])", name: "starter_deck_receipts_era_check"
  end

  create_table "user_challenges", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.integer "number", null: false
    t.bigint "match_id"
    t.datetime "created_at", null: false
    t.index ["match_id"], name: "index_user_challenges_on_match_id"
    t.index ["user_id", "number"], name: "index_user_challenges_on_user_id_and_number", unique: true
  end

  create_table "users", force: :cascade do |t|
    t.string "email", null: false
    t.string "password_digest", null: false
    t.string "nickname", null: false
    t.string "age_group", null: false
    t.string "role", default: "player", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.datetime "email_verified_at"
    t.datetime "terms_accepted_at"
    t.integer "level", default: 1, null: false
    t.integer "dp_earned", default: 0, null: false
    t.bigint "seen_pack_ids", default: [], null: false, array: true
    t.datetime "banned_at"
    t.datetime "banned_until"
    t.text "ban_reason"
    t.string "avatar"
    t.integer "level_started_dp", default: 0, null: false
    t.index "lower((nickname)::text)", name: "index_users_on_lower_nickname", unique: true
    t.index ["email"], name: "index_users_on_email", unique: true
    t.check_constraint "age_group::text = ANY (ARRAY['13-17'::character varying::text, '18+'::character varying::text])", name: "users_age_group_check"
    t.check_constraint "role::text = ANY (ARRAY['player'::character varying::text, 'admin'::character varying::text])", name: "users_role_check"
  end

  create_table "web_vitals", force: :cascade do |t|
    t.string "route", null: false
    t.string "device", null: false
    t.integer "lcp"
    t.integer "inp"
    t.float "cls"
    t.integer "fcp"
    t.integer "ttfb"
    t.datetime "created_at", null: false
    t.string "navigation"
    t.integer "ttfb_wait"
    t.integer "ttfb_dns"
    t.integer "ttfb_connection"
    t.integer "ttfb_request"
    t.integer "lcp_render"
    t.string "lcp_target"
    t.string "cls_target"
    t.integer "lcp_load_delay"
    t.integer "lcp_load_time"
    t.index ["created_at"], name: "index_web_vitals_on_created_at"
    t.check_constraint "char_length(cls_target::text) <= 120", name: "web_vitals_cls_target_check"
    t.check_constraint "char_length(lcp_target::text) <= 120", name: "web_vitals_lcp_target_check"
    t.check_constraint "char_length(route::text) >= 1 AND char_length(route::text) <= 80", name: "web_vitals_route_check"
    t.check_constraint "cls >= 0::double precision AND cls <= 10::double precision", name: "web_vitals_cls_check"
    t.check_constraint "device::text = ANY (ARRAY['mobile'::character varying::text, 'desktop'::character varying::text])", name: "web_vitals_device_check"
    t.check_constraint "fcp >= 0 AND fcp <= 60000", name: "web_vitals_fcp_check"
    t.check_constraint "inp >= 0 AND inp <= 60000", name: "web_vitals_inp_check"
    t.check_constraint "lcp >= 0 AND lcp <= 60000", name: "web_vitals_lcp_check"
    t.check_constraint "lcp_load_delay >= 0 AND lcp_load_delay <= 60000", name: "web_vitals_lcp_load_delay_check"
    t.check_constraint "lcp_load_time >= 0 AND lcp_load_time <= 60000", name: "web_vitals_lcp_load_time_check"
    t.check_constraint "lcp_render >= 0 AND lcp_render <= 60000", name: "web_vitals_lcp_render_check"
    t.check_constraint "navigation::text = ANY (ARRAY['navigate'::character varying, 'reload'::character varying, 'back-forward'::character varying, 'back-forward-cache'::character varying, 'prerender'::character varying, 'restore'::character varying]::text[])", name: "web_vitals_navigation_check"
    t.check_constraint "num_nonnulls(lcp, inp, cls, fcp, ttfb) > 0", name: "web_vitals_metrics_check"
    t.check_constraint "ttfb >= 0 AND ttfb <= 60000", name: "web_vitals_ttfb_check"
    t.check_constraint "ttfb_connection >= 0 AND ttfb_connection <= 60000", name: "web_vitals_ttfb_connection_check"
    t.check_constraint "ttfb_dns >= 0 AND ttfb_dns <= 60000", name: "web_vitals_ttfb_dns_check"
    t.check_constraint "ttfb_request >= 0 AND ttfb_request <= 60000", name: "web_vitals_ttfb_request_check"
    t.check_constraint "ttfb_wait >= 0 AND ttfb_wait <= 60000", name: "web_vitals_ttfb_wait_check"
  end

  add_foreign_key "admin_actions", "bug_reports", on_delete: :nullify
  add_foreign_key "admin_actions", "matches", on_delete: :nullify
  add_foreign_key "admin_actions", "users", column: "admin_id", on_delete: :nullify
  add_foreign_key "admin_actions", "users", on_delete: :nullify
  add_foreign_key "banlist_entries", "banlists"
  add_foreign_key "banlist_entries", "cards"
  add_foreign_key "bug_reports", "cards"
  add_foreign_key "bug_reports", "matches", on_delete: :nullify
  add_foreign_key "bug_reports", "users"
  add_foreign_key "card_conversions", "cards"
  add_foreign_key "card_conversions", "users"
  add_foreign_key "character_unlocks", "users"
  add_foreign_key "character_wins", "users"
  add_foreign_key "code_unlocks", "users"
  add_foreign_key "collection_cards", "cards"
  add_foreign_key "collection_cards", "users"
  add_foreign_key "converter_group_cards", "cards"
  add_foreign_key "converter_group_cards", "converter_groups"
  add_foreign_key "deck_cards", "cards"
  add_foreign_key "deck_cards", "decks"
  add_foreign_key "decks", "users"
  add_foreign_key "dp_transactions", "users"
  add_foreign_key "game_settings", "users", column: "updated_by_id", on_delete: :nullify
  add_foreign_key "match_players", "matches"
  add_foreign_key "match_players", "users", on_delete: :nullify
  add_foreign_key "match_responses", "matches"
  add_foreign_key "matches", "rooms", on_delete: :nullify
  add_foreign_key "mission_completions", "cards"
  add_foreign_key "mission_completions", "matches", on_delete: :nullify
  add_foreign_key "mission_completions", "users"
  add_foreign_key "pack_cards", "cards"
  add_foreign_key "pack_cards", "packs"
  add_foreign_key "pack_openings", "packs"
  add_foreign_key "pack_openings", "users"
  add_foreign_key "player_records", "users"
  add_foreign_key "room_players", "decks", on_delete: :nullify
  add_foreign_key "room_players", "rooms"
  add_foreign_key "room_players", "users"
  add_foreign_key "rooms", "users", column: "owner_id"
  add_foreign_key "sessions", "users"
  add_foreign_key "starter_deck_receipts", "users"
  add_foreign_key "user_challenges", "matches", on_delete: :nullify
  add_foreign_key "user_challenges", "users"
end
