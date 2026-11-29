# Salas de duelo (escopo 3.6 e 5.6; ADR 0010). Cada mudança avisa quem está na sala pelo
# tempo real (room.updated, com a sala vista por aquele jogador); quem está sem tempo real
# consulta GET /api/rooms/:code.
class Api::RoomsController < Api::BaseController
  include RoomReplacement

  before_action :require_authentication
  before_action(only: :create) { require_switch("rooms") }
  before_action :set_room, only: %i[join leave ready hand first kick]

  rescue_from Rooms::Opening::Invalid do |error|
    render_error(:unprocessable_content, error.message)
  end

  # GET /api/rooms: as salas públicas esperando gente, as mais novas primeiro.
  def index
    mine = Room.alive.with_player(current_user).includes(players: :user).take
    rooms = Room.listed.where.not(id: mine&.id).includes(:owner).order(created_at: :desc).limit(50).to_a
    # Quantos em cada sala, numa consulta só (sem carregar os jogadores).
    counts = RoomPlayer.where(room_id: rooms.map(&:id)).group(:room_id).count
    render json: { data: rooms.map { |room| Rooms::View.summary(room, counts.fetch(room.id, 0)) },
                   mine: (Rooms::View.seen_by(mine, current_user.id) if mine) }
  end

  # GET /api/rooms/:code
  def show
    room = find_room(Room.includes(players: :user))
    render json: { data: Rooms::View.seen_by(room, current_user.id) }
  end

  # POST /api/rooms: cria a sala com as opções e senta o dono no primeiro lugar.
  def create
    return in_duel if in_duel?

    room = Room.new(owner: current_user, code: Room.new_code, **room_params)
    # Tempo fora das opções não cria a sala (e quem estava em outra continua nela).
    return render_error(:unprocessable_content, "Confira as opções da sala.", room.errors.to_hash) unless room.valid?

    current_user.with_lock do
      Rooms::Departure.of(current_user, replace: replace?)
      room.save!
      room.players.create!(user: current_user, seat: 0)
    end
    render json: { data: Rooms::View.seen_by(room, current_user.id) }, status: :created
  end

  # POST /api/rooms/:code/join: senta no primeiro lugar livre (quem já está nela, fica).
  def join
    unless @room.players.exists?(user: current_user)
      return in_duel if in_duel?
      return render_error(:unprocessable_content, "Esta sala já está em duelo.") unless @room.waiting?
      return full_room unless @room.free_seat

      current_user.with_lock do
        Rooms::Departure.of(current_user, replace: replace?)
        @room.players.create!(user: current_user, seat: @room.free_seat)
      end
    end
    render json: { data: Rooms::View.seen_by(Rooms::Broadcast.update(@room.id), current_user.id) }
  rescue ActiveRecord::RecordNotUnique
    # Duas pessoas pegaram o último lugar ao mesmo tempo: o índice deixa só uma.
    full_room
  end

  # POST /api/rooms/:code/leave: sai da sala. Se o dono sai, a sala fecha para todos. No meio
  # do duelo, não: primeiro se desiste dele (na mesa).
  def leave
    player = @room.players.find_by!(user: current_user)
    return render_error(:unprocessable_content, "Desista do duelo antes de sair da sala.") unless @room.waiting?

    Rooms::Departure.call(player)
    head :no_content
  end

  # POST /api/rooms/:code/ready: escolhe o deck e fica pronto (ou deixa de ficar). O deck
  # precisa valer com as regras da sala. Com todos prontos, a sala passa para o pedra, papel e
  # tesoura (hand e first).
  def ready
    player = @room.players.find_by!(user: current_user)
    return render_error(:unprocessable_content, "Esta sala já está em duelo.") unless @room.waiting?

    if ActiveModel::Type::Boolean.new.cast(params[:ready])
      # Sem deck no pedido (a revanche do resultado), vale o que o jogador já tinha escolhido.
      deck_id = params[:deck_id].presence || player.deck_id
      return render_error(:unprocessable_content, "Escolha um deck.") unless deck_id

      deck = current_user.decks.find(deck_id.to_s)
      validator = Decks::Validator.for(deck, banlist: @room.banlist)
      return render_error(:unprocessable_content, "Este deck não vale nesta sala.", { deck: validator.errors }) unless validator.valid?

      player.update!(deck:, ready: true)
    else
      player.update!(ready: false)
      Rooms::Opening.new(@room).reset!
    end
    render json: { data: Rooms::View.seen_by(Rooms::Broadcast.update(@room.id), current_user.id) }
  end

  # POST /api/rooms/:code/hand: { hand: "rock" | "paper" | "scissors" }. A mão do outro só
  # aparece para cada um quando todos escolheram.
  def hand
    player = @room.players.find_by!(user: current_user)
    Rooms::Opening.new(@room).hand!(player.seat, params[:hand].to_s)
    render json: { data: Rooms::View.seen_by(Rooms::Broadcast.update(@room.id), current_user.id) }
  end

  # POST /api/rooms/:code/first: { first: true | false }. Quem ganhou o pedra, papel e
  # tesoura escolhe se começa, e o duelo começa: quem estava na sala vai para a partida.
  def first
    player = @room.players.find_by!(user: current_user)
    match = Rooms::Opening.new(@room).first!(player.seat, ActiveModel::Type::Boolean.new.cast(params[:first]))
    room = Rooms::Broadcast.update(@room.id)
    return render_error(:unprocessable_content, "Um deck mudou e não vale mais nesta sala: escolham de novo.") unless match

    Rooms::Broadcast.publish(match.players.map(&:user_id), "match.started") { { code: @room.code, match_id: match.id } }
    render json: { data: Rooms::View.seen_by(room, current_user.id) }
  end

  # POST /api/rooms/:code/kick: o dono tira alguém da sala antes de começar.
  def kick
    return render_error(:forbidden, "Só quem criou a sala pode tirar alguém.") unless @room.owner_id == current_user.id
    return render_error(:unprocessable_content, "Esta sala já está em duelo.") unless @room.waiting?

    player = @room.players.where.not(user: current_user).find_by!(user_id: params.expect(:user_id))
    Rooms::Departure.call(player)
    Rooms::Broadcast.publish([ player.user_id ], "room.kicked") { { code: @room.code } }
    head :no_content
  end

  private

  def code_param = params[:code].to_s.upcase

  def set_room
    @room = find_room(Room)
  end

  def find_room(scope) = scope.alive.find_by!(code: code_param)

  def room_params = params.permit(:public, :banlist, :destiny_draw, :decision_seconds, :duel_minutes).to_h.symbolize_keys

  # Durante o duelo, o jogador não troca de sala. O duelo com o prazo vencido (os dois saíram
  # da mesa) acaba aqui, por tempo, e não prende ninguém (escopo 3.7: desconexão vira derrota).
  def in_duel?
    # Contra personagem também: termina ou desiste antes de entrar numa sala.
    return true if Match.against_character(current_user)

    room = current_user.room_player&.room
    return false if room.nil? || room.waiting?

    match = room.matches.find_by(status: "dueling")
    return true unless match

    !finish_if_expired(match)
  end

  # Travada, para duas consultas não encerrarem a mesma partida. true se encerrou.
  def finish_if_expired(match)
    game = Matches::Game.new(match)
    return false unless game.expired?

    Match.transaction do
      match.lock!
      game.expire!
    end
    current_user.reload_room_player
    true
  end

  def in_duel = render_error(:unprocessable_content, "Você está num duelo.")

  def full_room = render_error(:unprocessable_content, "A sala está cheia.")
end
