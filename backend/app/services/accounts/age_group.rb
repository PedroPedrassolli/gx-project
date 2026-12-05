module Accounts
  module AgeGroup
    MINIMUM_AGE = 13
    ADULT_AGE = 18

    module_function

    def for(birth_date, today: Time.zone.today)
      age = age_on(birth_date, today)
      return if age < MINIMUM_AGE

      age < ADULT_AGE ? "13-17" : "18+"
    end

    def age_on(birth_date, today)
      had_birthday = today.month > birth_date.month ||
        (today.month == birth_date.month && today.day >= birth_date.day)
      today.year - birth_date.year - (had_birthday ? 0 : 1)
    end
  end
end
