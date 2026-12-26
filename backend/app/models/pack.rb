class Pack < ApplicationRecord
  include DmShelf

  PORTUGUESE = YAML.safe_load_file(Rails.root.join("db/seeds/jogo/nomes_dos_pacotes.yml")).freeze

  has_many :pack_cards, dependent: :destroy
  has_many :cards, through: :pack_cards

  scope :shown_to, lambda { |user|
    (NewEras.open_to?(user) ? all : where(upcoming: false)).on_shelf(DmEra.open_to?(user))
  }

  def self.title(name) = PORTUGUESE.fetch(name, name)
  def title = self.class.title(name)

  def self.dm_sources(user)
    DmEra.open_to?(user) ? where.not(dm_sources: []).order(:position).pluck(:name, :dm_sources).to_h : {}
  end

  def self.opened_with(names, user)
    (names + dm_sources(user).select { |_name, sources| sources.intersect?(names) }.keys).map { |name| title(name) }
  end
end
