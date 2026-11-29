require "test_helper"

class Accounts::MailingTest < ActiveSupport::TestCase
  let(:user) { User.create!(email: "jaden@example.com", password: "duelista123", nickname: "JadenYuki", age_group: "13-17") }

  def deliver = Accounts::Mailing.deliver(AccountMailer.email_verification(user))

  before do
    Rails.stubs(:cache).returns(ActiveSupport::Cache::MemoryStore.new)
    ActionMailer::Base.deliveries.clear
  end

  it "manda o e-mail na hora" do
    _(deliver).must_equal true
    _(ActionMailer::Base.deliveries.map(&:to)).must_equal [ [ "jaden@example.com" ] ]
  end

  it "para no teto do dia, abaixo da cota do Brevo, e volta a mandar no dia seguinte" do
    travel_to Time.utc(2026, 11, 29, 12) do
      Accounts::Mailing::DAILY_LIMIT.times { deliver }
      Rails.logger.expects(:error).with("E-mail não enviado: o teto de 250 por dia acabou.")
      _(deliver).must_equal false
    end
    _(ActionMailer::Base.deliveries.size).must_equal 250

    travel_to Time.utc(2026, 11, 30, 0, 1) do
      _(deliver).must_equal true
    end
  end

  it "erro do servidor de e-mail vai para o log sem o endereço da pessoa" do
    ActionMailer::MessageDelivery.any_instance.stubs(:deliver_now)
                                 .raises(Net::SMTPFatalError, "550 5.1.1 <jaden@example.com>: Recipient address rejected")
    Rails.logger.expects(:error).with("E-mail não enviado: Net::SMTPFatalError: 550 5.1.1 <[e-mail]>: Recipient address rejected")

    _(deliver).must_equal false
  end
end
