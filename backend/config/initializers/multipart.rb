ActionDispatch::Request.parameter_parsers = ActionDispatch::Request.parameter_parsers.merge(multipart_form: ->(_body) { {} })
