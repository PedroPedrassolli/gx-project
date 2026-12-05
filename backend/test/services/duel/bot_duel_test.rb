require "test_helper"

class Duel::BotDuelTest < ActiveSupport::TestCase
  let(:recording) { Duel::HealthCheck.recording }
  let(:match) { Duel::BotMatch.new(seed: recording[:seed], decks: recording[:decks]) }

  subject { match.play }

  it "termina sempre igual: o time 1 vence por PV no turno 20, depois de 403 respostas" do
    assert_equal [ 1, 1, 20, 403 ], [ subject.winner, subject.reason, subject.turns, subject.responses.size ]
  end

  it "não registra erro de script" do
    assert_empty subject.errors
  end

  it "refazer pelo replay dá exatamente as mesmas mensagens" do
    assert_equal subject.digest, match.replay(subject.responses)
  end

  it "bate com a gravação do /up/engine (se mudou de propósito, rode bin/rails duel:record_health_check)" do
    assert_equal recording[:responses], subject.responses.map { |response| response.unpack1("H*") }
  end
end
