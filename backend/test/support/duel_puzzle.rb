class DuelPuzzle < Duel::Engine
  FILLER = 732_302
  FACE_UP_ATTACK = 0x1
  FACE_DOWN_DEFENSE = 0x8

  def initialize(cards, decks: Array.new(2) { { main: [ FILLER ] * 40, extra: [] } }, **options)
    @puzzle = cards
    super(seed: [ 1, 2, 3, 4 ], decks:, destiny_draw: false, **options)
  end

  attr_reader :messages

  def next_prompt
    @messages = []
    loop do
      batch = advance
      @messages.concat(batch)
      prompt = batch.filter_map { |message| Duel::MessageParser.prompt(message) }.last
      automatic = Matches::AutoPlace.pick(prompt) if prompt&.dig(:type) == :select_place
      automatic = Matches::ChainRules::PASS if prompt&.dig(:type) == :select_chain && prompt[:chains].empty? && !prompt[:forced]
      return prompt unless automatic

      respond(automatic)
    end
  end

  def choose(prompt, choice)
    respond(Duel::ResponseEncoder.encode(prompt[:type], choice))
  end

  private

  def add_cards
    super
    @puzzle.each do |team, code, location, sequence, position|
      info = Duel::Native::NewCardInfo.new
      info[:team] = team
      info[:duelist] = 0
      info[:code] = code
      info[:con] = team
      info[:loc] = location
      info[:seq] = sequence
      info[:pos] = position
      Duel::Native.new_card(@handle, info)
    end
  end
end
