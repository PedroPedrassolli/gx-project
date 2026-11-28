module RoomReplacement
  extend ActiveSupport::Concern

  included do
    rescue_from Rooms::Departure::Taken do |error|
      render_error(:conflict, error.message)
    end
  end

  private

  def replace? = ActiveModel::Type::Boolean.new.cast(params[:replace])
end
