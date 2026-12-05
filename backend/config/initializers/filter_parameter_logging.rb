Rails.application.config.filter_parameters += [
  :passw, :email, :secret, :token, :_key, :crypt, :salt, :certificate, :otp, :ssn, :cvv, :cvc,
  :birth,
  /\Acode\z/, /\Anote\z/, /\Acontext\z/
]
