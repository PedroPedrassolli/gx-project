require "test_helper"

class PlainTextTest < ActiveSupport::TestCase
  it "a linha perde controles, invisíveis e inversão de texto, com os espaços juntados" do
    assert_equal "Herói Elemental", PlainText.line("  Her\u202Eói\u200B\u0007 \t Elemental\uFEFF\n")
    assert_equal "", PlainText.line(nil)
  end

  it "o bloco guarda as quebras de linha e as tabulações" do
    assert_equal "Tela quebrada\n\tlinha 2", PlainText.block(" Tela\u2066 quebrada\u0000\r\n\tlinha 2\u202C ")
  end

  it "não mexe em acento, emoji e no zero-width joiner dos emojis compostos" do
    assert_equal "Coração \u{1F468 200D 1F469} é", PlainText.line("Coração \u{1F468 200D 1F469} é")
  end
end
