module Rooms
  class Opening
    BEATS = { "rock" => "scissors", "paper" => "rock", "scissors" => "paper" }.freeze

    class Invalid < StandardError; end
    def initialize(room)
      @room = room
    end

    def active?
      players = @room.players
      @room.waiting? && players.size == @room.seats && players.all?(&:ready)
    end

    def hand!(seat, hand)
      locked do
        raise Invalid, "Agora não é hora de escolher a mão." unless active? && @room.chooser_seat.nil?
        raise Invalid, "Escolha pedra, papel ou tesoura." unless BEATS.key?(hand)
        raise Invalid, "Você já escolheu nesta rodada." if @room.hands.key?(seat.to_s)

        hands = @room.hands.merge(seat.to_s => hand)
        if hands.size < @room.seats
          @room.update!(hands:)
        else
          @room.update!(hands: {}, last_hands: hands, chooser_seat: winner(hands))
        end
      end
    end

    def first!(seat, first)
      locked do
        raise Invalid, "Quem escolhe quem começa é quem ganhou." unless active? && @room.chooser_seat == seat

        first_seat = first ? seat : @room.players.map(&:seat).find { |other| other != seat }
        Matches::Start.new(@room, first_seat:).call.tap { |match| reset! unless match }
      end
    end

    def reset!
      locked { @room.update!(hands: {}, last_hands: nil, chooser_seat: nil) if @room.hands.any? || @room.last_hands }
    end

    def view(seat)
      return unless active?

      { hand: @room.hands[seat.to_s], chosen: @room.hands.keys.map(&:to_i).sort,
        last: @room.last_hands&.transform_keys(&:to_i), chooser_seat: @room.chooser_seat }
    end

    private

    def locked(&)
      @room.with_lock do
        @room.players.reload
        yield
      end
    end

    def winner(hands)
      (seat, hand), (other, other_hand) = hands.to_a
      return if hand == other_hand

      (BEATS[hand] == other_hand ? seat : other).to_i
    end
  end
end
