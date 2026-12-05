class Current < ActiveSupport::CurrentAttributes
  attribute :session, :game_settings
  delegate :user, to: :session, allow_nil: true
end
