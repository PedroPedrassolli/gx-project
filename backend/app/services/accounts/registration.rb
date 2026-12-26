module Accounts
  class Registration
    attr_reader :user

    def initialize(params)
      @user = User.new(email: params[:email], password: params[:password].to_s, nickname: params[:nickname])
      @birth_date = params[:birth_date]
      @terms_accepted = ActiveModel::Type::Boolean.new.cast(params[:terms_accepted])
    end

    def save
      return false unless valid?

      User.transaction do
        user.save!
        Decks::EraStarter.give_first(user)
      end
      Mailing.deliver(AccountMailer.email_verification(user))
      true
    rescue ActiveRecord::RecordNotUnique
      user.validate
      false
    end

    private

    def valid?
      date = parse(@birth_date)
      user.age_group = AgeGroup.for(date) if date
      user.terms_accepted_at = Time.current if @terms_accepted
      user.validate
      user.errors.delete(:age_group)
      user.errors.add(:birth_date, birth_date_error(date)) unless user.age_group
      user.errors.add(:terms, I18n.t("accounts.terms.required")) unless @terms_accepted
      user.errors.none?
    end

    def birth_date_error(date)
      I18n.t(date ? :too_young : :invalid, scope: "accounts.birth_date")
    end

    def parse(text)
      Date.iso8601(text.to_s)
    rescue Date::Error, ArgumentError
      nil
    end
  end
end
