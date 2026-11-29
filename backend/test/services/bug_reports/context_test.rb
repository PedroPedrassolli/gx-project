require "test_helper"

class BugReports::ContextTest < ActiveSupport::TestCase
  it "guarda só as chaves conhecidas, com o tipo certo" do
    raw = { "screen" => "Loja", "installed" => true, "realtime" => "sim", "senha" => "segredo", "viewport" => 390,
            "duel" => { "match_id" => 12, "seq" => "3", "turn" => 4, "phase" => "main1", "events" => [ "draw", 7, "summon" ], "cookie" => "x" },
            "failed_requests" => [ { "method" => "POST", "path" => "/api/shop/purchases", "status" => 503, "request_id" => "abc", "body" => "x" }, "solto" ],
            "console_errors" => "não é lista" }

    assert_equal({ "screen" => "Loja", "installed" => true,
                   "failed_requests" => [ { "method" => "POST", "path" => "/api/shop/purchases", "status" => 503, "request_id" => "abc" } ],
                   "duel" => { "match_id" => 12, "turn" => 4, "phase" => "main1", "events" => %w[draw summon] } }, BugReports::Context.call(raw))
  end

  it "tira a query e o código da sala das rotas e apaga token de qualquer texto" do
    raw = { "route" => "/nova-senha?token=abc123#topo", "failed_requests" => [ { "path" => "/api/rooms/XYZ789/join?x=1" } ],
            "console_errors" => [ { "message" => "Falhou /verificar-email?token=s3cr3t&x=1 de novo" } ],
            "error" => { "stack" => "em /salas/ABC234 (token=zzz)" } }

    assert_equal({ "route" => "/nova-senha", "failed_requests" => [ { "path" => "/api/rooms/:code/join" } ],
                   "console_errors" => [ { "message" => "Falhou /verificar-email?token=[apagado]&x=1 de novo" } ],
                   "error" => { "stack" => "em /salas/ABC234 (token=[apagado])" } }, BugReports::Context.call(raw))
    assert_equal "/salas/:code", BugReports::Context.call({ "route" => "/salas/ABC234" })["route"]
  end

  it "contexto que não é objeto vira vazio" do
    assert_equal({}, BugReports::Context.call(nil))
    assert_equal({}, BugReports::Context.call([ { "screen" => "Loja" } ]))
    assert_equal({}, BugReports::Context.call("tela"))
  end
end
