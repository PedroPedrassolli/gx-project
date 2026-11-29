require "test_helper"

class Accounts::CommonPasswordsTest < ActiveSupport::TestCase
  it "conhece as 3.000 senhas mais usadas de 8 caracteres ou mais, sem diferenciar maiúsculas" do
    assert_equal 3_000, Accounts::CommonPasswords.list.size
    assert Accounts::CommonPasswords.include?("password")
    assert Accounts::CommonPasswords.include?("QWERTYUIOP")
    assert_not Accounts::CommonPasswords.include?("duelista123")
    assert_empty Accounts::CommonPasswords.list.select { |password| password.size < 8 }
  end
end
