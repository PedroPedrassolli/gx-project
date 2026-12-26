require "test_helper"

class Api::VitalsControllerTest < ActionDispatch::IntegrationTest
  METRICS = { LCP: 2310.4, INP: 96, CLS: 0.0123, FCP: 1180.9, TTFB: 410.2 }.freeze

  def send_vitals(headers: {}, **body)
    post api_vitals_path, params: { route: "/cartas", device: "mobile", metrics: METRICS, **body }, headers:, as: :json
  end

  def saved = WebVital.sole.values_at(:route, :device, :lcp, :inp, :cls, :fcp, :ttfb)

  describe "com a proteção CSRF ligada, como em produção" do
    before { Api::BaseController.allow_forgery_protection = true }
    after { Api::BaseController.allow_forgery_protection = false }

    it "guarda a visita sem login, sem token e sem mexer no cookie de sessão" do
      send_vitals

      assert_equal 204, response.status
      assert_nil response.headers["Set-Cookie"]
      assert_equal [ "/cartas", "mobile", 2310, 96, 0.0123, 1181, 410 ], saved
    end
  end

  it "guarda só as medidas que vieram e ignora o que não é número" do
    send_vitals(route: "/duelo/:id", device: "desktop", metrics: { LCP: "900", INP: [ 1 ], CLS: { a: 1 }, TTFB: 120, XYZ: 5 })

    assert_equal 204, response.status
    assert_equal [ "/duelo/:id", "desktop", nil, nil, nil, nil, 120 ], saved
  end

  it "guarda como a página abriu, as partes do TTFB e do LCP e os elementos do LCP e do CLS" do
    send_vitals(details: { navigation: "reload", ttfb_wait: 0, ttfb_dns: 9000.2, ttfb_connection: 1500, ttfb_request: 80,
                           lcp_load_delay: 3900.4, lcp_load_time: 1200, lcp_render: 2100.6,
                           lcp_target: "main > img.hero-card", cls_target: "a" * 200 })

    assert_equal 204, response.status
    assert_equal [ "reload", 0, 9000, 1500, 80, 3900, 1200, 2101, "main > img.hero-card", "a" * 120 ],
                 WebVital.sole.values_at(:navigation, *WebVital::PARTS, *WebVital::TARGETS)
  end

  it "descarta o detalhe fora do formato e guarda as medidas mesmo assim" do
    [ { navigation: "soft-navigation", ttfb_dns: -5, ttfb_request: 70_000, lcp_load_delay: -1, lcp_load_time: 60_001,
        lcp_render: "100", lcp_target: [ "x" ], cls_target: { a: 1 } },
      "navigation=reload", [ 1 ] ].each { |details| send_vitals(details:) }

    assert_equal [ 204 ], [ response.status ]
    assert_equal 3, WebVital.count
    assert_equal [ [ nil ] * 10 ] * 3,
                 WebVital.order(:id).map { |vital| vital.values_at(:navigation, *WebVital::PARTS, *WebVital::TARGETS) }
  end

  it "recusa tela fora do formato, aparelho desconhecido, medida absurda e visita sem medida" do
    [ { route: "cartas" }, { route: "/Cartas?x=1" }, { route: "/#{'a' * 80}" }, { route: [ "/cartas" ] },
      { device: "tv" }, { metrics: { LCP: -1 } }, { metrics: { INP: 60_001 } }, { metrics: { CLS: 11 } },
      { metrics: {} }, { metrics: "LCP=1" } ].each do |body|
      send_vitals(**body)
      assert_equal 422, response.status, body.inspect
    end

    assert_equal 0, WebVital.count
  end

  it "recusa o pedido de outro site" do
    send_vitals(headers: { "Origin" => "https://outro.example" })

    assert_equal 403, response.status
    assert_equal 0, WebVital.count
  end

  it "apaga as medidas com mais de 28 dias quando chega uma nova" do
    old = WebVital.create!(route: "/loja", device: "mobile", lcp: 1000, created_at: 29.days.ago)
    recent = WebVital.create!(route: "/loja", device: "mobile", lcp: 1000, created_at: 27.days.ago)
    send_vitals

    assert_equal [ recent.id, WebVital.last.id ], WebVital.order(:id).ids
    assert_not WebVital.exists?(old.id)
  end
end
