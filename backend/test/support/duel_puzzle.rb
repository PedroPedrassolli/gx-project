class DuelPuzzle < Duel::Engine
  FILLER = 732_302
  FACE_UP_ATTACK = 0x1
  FACE_DOWN_DEFENSE = 0x8

  def initialize(cards)
    @puzzle = cards
    super(seed: [ 1, 2, 3, 4 ], decks: Array.new(2) { { main: [ FILLER ] * 40, extra: [] } }, destiny_draw: false)
  end

  def next_prompt
    loop do
      prompt = advance.filter_map { |message| Duel::MessageParser.prompt(message) }.last
      automatic = Matches::AutoPlace.pick(prompt) if prompt&.dig(:type) == :select_place
      automatic = Matches::Game::PASS if prompt&.dig(:type) == :select_chain && prompt[:chains].empty? && !prompt[:forced]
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
