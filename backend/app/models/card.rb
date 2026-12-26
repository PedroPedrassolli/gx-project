class Card < ApplicationRecord
  self.ignored_columns += %w[upcoming]

  ERA_NAMES = { "dm" => "DM", "gx" => "GX", "5ds" => "5D's", "zexal" => "ZEXAL", "arcv" => "Arc-V" }.freeze
  ERAS = ERA_NAMES.keys.freeze
  ERA_GROUPS = { "gx" => %w[dm gx], "5ds" => %w[5ds], "zexal" => %w[zexal], "arcv" => %w[arcv] }.freeze

  has_many :pack_cards, dependent: :destroy
  has_many :packs, through: :pack_cards
  has_many :banlist_entries, dependent: :destroy
  has_many :converter_group_cards, dependent: :destroy

  def self.eras(codes) = where(engine_code: codes.uniq).pluck(:engine_code, :era).to_h

  def title = name_pt || name
  def extra_deck? = monster_types.intersect?(Decks::Validator::EXTRA_DECK_TYPES)
  def deck_section = extra_deck? ? "extra" : "main"
  def summary = { id:, name:, name_pt:, image: image_code }.compact
end
