module Accounts
  # Tudo o que guardamos de um jogador (LGPD, direito de acesso e portabilidade). Tabela nova
  # ligada à conta faz o teste da exportação e da exclusão falhar até entrar aqui.
  class DataExport
    ACCOUNT = %i[email email_verified_at nickname age_group role terms_accepted_at created_at
                 level dp_earned banned_at banned_until ban_reason avatar].freeze

    def initialize(user)
      @user = user
    end

    def as_json(*)
      { exported_at: Time.current, account: @user.slice(*ACCOUNT), duel_record:, sessions:, collection:, decks:, dp:,
        pack_openings:, matches:, challenges:, missions:, secret_codes:, conversions:, characters:, admin_actions:,
        moderation:, room:, bug_reports: }.as_json
    end

    private

    def duel_record = @user.player_record&.slice(*PlayerRecord::COUNTERS)

    def sessions = @user.sessions.order(:created_at).map { |session| { created_at: session.created_at } }

    def collection
      @user.collection_cards.includes(:card).order(:obtained_at, :id).map do |row|
        { card: row.card.name, quantity: row.quantity, obtained_at: row.obtained_at }
      end
    end

    def decks = @user.decks.includes(deck_cards: :card).order(:name).map { |deck| deck_json(deck) }

    def deck_json(deck)
      cards = deck.deck_cards.sort_by(&:id).map do |row|
        { card: row.card.name, section: row.section, quantity: row.quantity, destiny: row.destiny }
      end
      { name: deck.name, created_at: deck.created_at, updated_at: deck.updated_at, cards: }
    end

    # O razão do DP (GXP-85): cada crédito e débito, com o saldo depois dele.
    def dp = columns(@user.dp_transactions, :amount, :balance_after, :reason, :note, :created_at)

    # Os pacotes abertos na loja, com o nome de cada carta que saiu.
    def pack_openings
      openings = @user.pack_openings.includes(:pack).order(:id).to_a
      names = Card.where(id: openings.flat_map { |opening| opening.cards.pluck("id") }).pluck(:id, :name).to_h
      openings.map do |opening|
        { pack: opening.pack.name, opened_at: opening.created_at, cards: opening.cards.map { |card| names[card["id"]] } }
      end
    end

    # As partidas do jogador: quando foram, como acabaram e quanto DP renderam.
    def matches
      MatchPlayer.where(user_id: @user.id).includes(:match).order(:id).map do |player|
        match = player.match
        result = if match.winner_team.nil? then "empate" elsif match.winner_team == player.team then "vitória" else "derrota" end
        { started_at: match.created_at, finished_at: match.finished_at, result: (result if match.finished_at),
          dp: player.rewards&.dig("total"), chain_mode: player.chain_mode, self_chain: player.self_chain,
          choose_order: player.choose_order }
      end
    end

    def challenges
      @user.user_challenges.order(:number).map do |row|
        { number: row.number, label: Economy::Challenges.label(row.number), completed_at: row.created_at }
      end
    end

    def missions
      @user.mission_completions.includes(:card).order(:created_at, :id).map do |row|
        { mission: Economy::Missions.name_of(row.mission), period: row.period, card: row.card&.name, completed_at: row.created_at }
      end
    end

    def secret_codes = @user.code_unlocks.order(:created_at, :id).map { |row| { code: row.code, unlocked_at: row.created_at } }

    # As conversões de cartas repetidas (GXP-90): o que foi gasto e a carta que saiu.
    def conversions
      rows = @user.card_conversions.includes(:card).order(:id).to_a
      names = Card.where(id: rows.flat_map { |row| row.spent.keys }).pluck(:id, :name).to_h
      rows.map do |row|
        { converted_at: row.created_at, spent: row.spent.to_h { |id, quantity| [ names[id.to_i], quantity ] }, card: row.card.name }
      end
    end

    # As vitórias contra os personagens (ADR 0013).
    def characters
      @user.character_wins.order(:created_at, :id).map do |row|
        { character: Characters::Roster.name_of(row.character), wins: row.wins, first_win_at: row.created_at }
      end
    end

    def admin_actions = columns(@user.admin_actions, :kind, :reason, :before, :after, :created_at)

    def moderation = columns(AdminAction.where(admin_id: @user.id), :kind, :reason, :created_at)

    def room
      player = @user.room_player
      { code: player.room.code, owner: player.room.owner_id == @user.id, joined_at: player.created_at } if player
    end

    def columns(rows, *names) = rows.order(:id).map { |row| row.slice(*names) }

    def bug_reports
      @user.bug_reports.includes(:card).order(:id).map do |report|
        { number: report.id, reason: report.reason, note: report.note, card: report.card&.name, context: report.context,
          user_agent: report.user_agent, state: report.state, created_at: report.created_at }
      end
    end
  end
end
