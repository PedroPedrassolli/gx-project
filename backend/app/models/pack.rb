class Pack < ApplicationRecord
  PORTUGUESE = YAML.safe_load_file(Rails.root.join("db/seeds/jogo/nomes_dos_pacotes.yml")).freeze

  self.ignored_columns += %w[upcoming dm_era dm_cover dm_sources]

  has_many :pack_cards, dependent: :destroy
  has_many :cards, through: :pack_cards

  scope :on_sale, -> { where(id: PackCard.select(:pack_id)) }

  def self.title(name) = PORTUGUESE.fetch(name, name)
  def title = self.class.title(name)

  def self.sources = where("sources <> '[]'").order(:position).pluck(:name, :sources).to_h

  def self.opened_with(names)
    (names + sources.select { |_name, sources| sources.intersect?(names) }.keys).map { |name| title(name) }
  end
end
