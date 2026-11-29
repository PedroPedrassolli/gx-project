module PlainText
  HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/

  module_function

  def line(text) = text.to_s.gsub(HIDDEN, "").squish

  def block(text) = text.to_s.gsub(HIDDEN, "").strip
end
