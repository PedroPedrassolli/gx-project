module DmShelf
  extend ActiveSupport::Concern

  included do
    scope :on_shelf, ->(dm) { where(dm_era: [ nil, dm ]) }
  end
end
