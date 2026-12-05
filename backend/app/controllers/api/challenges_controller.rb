class Api::ChallengesController < Api::BaseController
  before_action :require_authentication

  def index
    done = current_user.user_challenges.pluck(:number).to_set
    challenges = Economy::Challenges::SHOWN.map do |challenge|
      challenge.slice(:number, :label).merge(done: done.include?(challenge[:number]), possible: challenge[:check].present?)
    end
    render json: { data: { done: done.size, total: challenges.size, challenges: } }
  end
end
