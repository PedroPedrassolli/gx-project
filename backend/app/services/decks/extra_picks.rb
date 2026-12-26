module Decks
  class ExtraPicks
    LIKELY = { "Fusion" => Plan::LIKELY**2 }.freeze
    USUAL = 0.2
    VARIED = "different Attributes"

    def initialize(main)
      @main = main
      @found = {}
    end

    def possible?(target) = choices(target).any? { |requests| enough?(requests) }

    def likely?(target)
      likely = LIKELY.fetch(target.types.first, USUAL)
      choices(target).select { |requests| enough?(requests) }.any? { |requests| chance(requests.grep(Request)) >= likely }
    end

    private

    def choices(target) = varied?(target) ? target.parts.choices : []
    def varied?(target) = target.materials.exclude?(VARIED) || @main.keys.select { |traits| target.parts.accepts?(traits) }.map { |traits| traits.card.card_attribute }.uniq.many?
    def found(request) = @found[request.key] ||= @main.select { |traits, _copies| request.met_by?(traits) }
    def chance(requests) = requests.reduce(1.0) { |all, request| all * Needs.chance(request.amount, found(request).values.sum) }

    def enough?(requests)
      requests.all? { |request| found(request).values.sum >= request.amount } && requests.map { |request| found(request) }.reduce({}, :merge).values.sum >= requests.sum(&:amount)
    end
  end
end
