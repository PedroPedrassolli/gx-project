import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { ApiError, isConflict } from "../api.ts";
import { useSession } from "../account/session.ts";
import { catalogQuery } from "../catalog/data.ts";
import { useDecks } from "../decks/api.ts";
import { deckSizeProblem } from "../decks/deck.ts";
import { PageNotice, SignInFirst } from "../PageNotice.tsx";
import { useRealtime } from "../realtime/useRealtime.ts";
import { roomAction, useRoom, type Hand, type Opening, type Room, type RoomPlayer } from "./api.ts";
import { CopyCode } from "./CopyCode.tsx";
import { LeaveRoomDialog } from "./LeaveRoomDialog.tsx";
import { HANDS, handName, roundText } from "./opening.ts";
import { decisionChip, duelChip, expiryText } from "./times.ts";
import { preloadDuelPage } from "../duel/preload.ts";
import { queryKeys } from "../queryKeys.ts";

// Sala de espera (escopo 4, "Salas"): os lugares frente a frente, quem já está pronto e o
// deck de cada um. O duelo começa quando todos estão prontos (GXP-48).
export function RoomPage() {
  const code = (useParams().code ?? "").toUpperCase();
  return <WaitingRoom key={code} code={code} />;
}

function WaitingRoom({ code }: { code: string }) {
  const session = useSession();
  const user = session.data?.user;
  const client = useQueryClient();
  // Enquanto a sala espera, chega o que o duelo vai usar: o catálogo (nome e imagem das
  // cartas da mesa) e o código da tela do duelo. Quando o duelo começa, a mesa abre pronta.
  useEffect(() => {
    void client.prefetchQuery(catalogQuery);
    void preloadDuelPage();
  }, [client]);
  const navigate = useNavigate();
  const refreshSession = () => client.invalidateQueries({ queryKey: queryKeys.session });
  const leaveTo = (notice: string) => {
    void refreshSession();
    navigate("/salas", { state: { notice } });
  };
  const mode = useRealtime(user?.id, (event, data) => {
    // O canal é do jogador: o aviso pode ser de outra sala.
    if ((data as { code?: string } | null)?.code !== code) return;
    if (event === "room.updated") client.setQueryData(queryKeys.room(code), data as Room);
    if (event === "match.started") navigate(`/duelo/${(data as { match_id: number }).match_id}`);
    if (event === "room.closed") leaveTo("O dono fechou a sala.");
    if (event === "room.kicked") leaveTo("Quem criou a sala tirou você dela.");
  });
  const room = useRoom(code, mode, Boolean(user));
  const decks = useDecks(Boolean(user));
  const [deckId, setDeckId] = useState("");
  const [asking, setAsking] = useState(false);

  const update = (data: Room | undefined) =>
    data && client.setQueryData(queryKeys.room(code), data);
  const join = useMutation({
    mutationFn: (replace: boolean) => roomAction(code, "join", replace ? { replace } : undefined),
    onSuccess: (data) => {
      update(data);
      setAsking(false);
      void refreshSession();
    },
    onError: (error) => {
      if (isConflict(error)) void refreshSession().then(() => setAsking(true));
    },
  });
  const joinError = isConflict(join.error) ? null : join.error;
  const ready = useMutation({
    mutationFn: (body: { deck_id?: string; ready: boolean }) => roomAction(code, "ready", body),
    onSuccess: update,
  });
  const kick = useMutation({
    mutationFn: (userId: number) => roomAction(code, "kick", { user_id: userId }),
    onSuccess: () => room.refetch(),
  });
  const leave = useMutation({
    mutationFn: () => roomAction(code, "leave"),
    onSuccess: () => {
      void refreshSession();
      navigate("/salas");
    },
  });
  const gone = room.error instanceof ApiError && room.error.status === 404;
  const loaded = Boolean(room.data);
  useEffect(() => {
    if (!gone) return;
    void client.invalidateQueries({ queryKey: queryKeys.session });
    if (loaded) navigate("/salas", { state: { notice: "A sala fechou." } });
  }, [gone, loaded, client, navigate]);
  const inRoom = Boolean(user && room.data?.players.some((player) => player.user_id === user.id));
  const [wasInRoom, setWasInRoom] = useState(false);
  if (inRoom && !wasInRoom) setWasInRoom(true);
  const kicked = wasInRoom && !inRoom && room.data?.status === "waiting" && leave.isIdle && !gone;
  useEffect(() => {
    if (!kicked) return;
    void client.invalidateQueries({ queryKey: queryKeys.session });
    navigate("/salas", { state: { notice: "Quem criou a sala tirou você dela." } });
  }, [kicked, client, navigate]);

  if (session.isSuccess && !user) {
    return <SignInFirst title={`Sala ${code}`} reason="para jogar" />;
  }
  if (room.error && !room.data) {
    return (
      <PageNotice title={`Sala ${code}`}>
        <p role="alert">
          {gone
            ? "Não achamos esta sala. Confira o código ou crie outra."
            : "Não deu para abrir a sala agora. Confira a internet e tente de novo."}
        </p>
        <p>
          <Link to="/salas">Ver as salas</Link>
        </p>
      </PageNotice>
    );
  }
  if (!room.data || !user) {
    return (
      <PageNotice title={`Sala ${code}`}>
        <p role="status">Carregando a sala…</p>
      </PageNotice>
    );
  }

  const data = room.data;
  // Em duelo (o aviso pode não ter chegado, sem tempo real): vai para a mesa. Só com a sala
  // lida agora: a guardada de antes do duelo levaria de volta à mesa quem acabou de sair do
  // resultado para a revanche.
  if (data.status === "dueling" && data.match_id) {
    if (!room.isFetchedAfterMount) {
      return (
        <PageNotice title={`Sala ${code}`}>
          <p role="status">Carregando a sala…</p>
        </PageNotice>
      );
    }
    return <Navigate to={`/duelo/${data.match_id}`} replace />;
  }
  const me = data.players.find((player) => player.user_id === user.id);
  const owner = data.owner_id === user.id;
  const chosenDeck = deckId || String(me?.deck_id ?? "");
  // Por que "Estou pronto" não faz sentido agora (GXP-117): sem deck ou com deck que já não
  // vale pela contagem. O resto o servidor confere e responde com o que falta.
  const deck = decks.data?.find((item) => String(item.id) === chosenDeck);
  const notReady =
    me && !me.ready
      ? !chosenDeck
        ? "Escolha um deck para ficar pronto."
        : deck && deckSizeProblem(deck.counts)
      : undefined;
  const full = data.players.length >= data.seats;
  const deckErrors = ready.error instanceof ApiError ? (ready.error.fields.deck ?? []) : [];

  function startJoin() {
    if (session.data?.room || session.data?.duel) setAsking(true);
    else join.mutate(false);
  }

  return (
    <main className="page room-page">
      <h1>Sala {code}</h1>
      <p className="room-options">
        <span>{data.public ? "Pública" : "Privada"}</span>
        <span>{data.banlist ? "Banlist do jogo" : "Sem banlist"}</span>
        <span>{data.destiny_draw ? "Destiny Draw ligado" : "Destiny Draw desligado"}</span>
        <span>{decisionChip(data.decision_seconds)}</span>
        <span>{duelChip(data.duel_minutes)}</span>
      </p>
      <CopyCode code={code} />
      {me && data.expires_at && <p className="hint">{expiryText(data.expires_at)}</p>}

      <ol className="seats" aria-label="Lugares">
        {Array.from({ length: data.seats }, (_, seat) => {
          const player = data.players.find((item) => item.seat === seat);
          return player ? (
            <Seat
              key={seat}
              player={player}
              ownerId={data.owner_id}
              onKick={
                owner && player.user_id !== user.id ? () => kick.mutate(player.user_id) : undefined
              }
            />
          ) : (
            <li key={seat} className="seat empty">
              Vaga livre
            </li>
          );
        })}
      </ol>

      {me && data.opening && (
        <OpeningPanel
          code={code}
          opening={data.opening}
          me={me}
          other={data.players.find((player) => player.user_id !== user.id)}
          onUpdate={update}
        />
      )}

      {me ? (
        <section aria-labelledby="my-deck-title" className="my-deck">
          <h2 id="my-deck-title">Seu deck</h2>
          <div className="form-field">
            <label htmlFor="room-deck">Deck</label>
            <select
              id="room-deck"
              value={chosenDeck}
              disabled={me.ready}
              onChange={(event) => setDeckId(event.target.value)}
            >
              <option value="">Escolha um deck</option>
              {decks.data?.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>
          </div>
          <p className="actions">
            <button
              type="button"
              className="cta"
              disabled={ready.isPending || Boolean(notReady)}
              aria-describedby={notReady ? "ready-reason" : undefined}
              onClick={() => ready.mutate({ deck_id: chosenDeck, ready: !me.ready })}
            >
              {me.ready ? "Não estou pronto" : "Estou pronto"}
            </button>
            <button type="button" disabled={leave.isPending} onClick={() => leave.mutate()}>
              Sair da sala
            </button>
          </p>
          {notReady && (
            <p id="ready-reason" className="hint">
              {notReady}
            </p>
          )}
          {ready.error && (
            <div role="alert" className="form-error">
              <p>{ready.error.message}</p>
              {deckErrors.length > 0 && (
                <ul>
                  {deckErrors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      ) : (
        <p className="actions">
          <button
            type="button"
            className="cta"
            disabled={join.isPending || full}
            aria-describedby={full ? "join-reason" : undefined}
            onClick={startJoin}
          >
            Entrar na sala
          </button>
          {full && (
            <span id="join-reason" className="hint">
              A sala está cheia.
            </span>
          )}
          {joinError && !asking && (
            <span role="alert" className="form-error">
              {joinError.message}
            </span>
          )}
        </p>
      )}
      {asking && (
        <LeaveRoomDialog
          then="entrar nesta"
          confirm="entrar"
          pending={join.isPending}
          error={joinError}
          onConfirm={() => join.mutate(true)}
          onClose={() => setAsking(false)}
        />
      )}
      <p className="muted" role="status">
        {mode === "live" ? "Ao vivo." : "Sem tempo real agora: a sala atualiza a cada 2 segundos."}
      </p>
    </main>
  );
}

// Um lugar ocupado: o apelido, se criou a sala e se já está pronto.
// Quem começa (GXP-81): cada um escolhe a mão sem ver a do outro; quem ganha escolhe se
// começa. Quem deixa de estar pronto (ou sai) faz a escolha recomeçar.
function OpeningPanel(props: {
  code: string;
  opening: Opening;
  me: RoomPlayer;
  other?: RoomPlayer;
  onUpdate: (room: Room | undefined) => unknown;
}) {
  const { code, opening, me, onUpdate } = props;
  const name = props.other?.nickname ?? "o oponente";
  const hand = useMutation({
    mutationFn: (value: Hand) => roomAction(code, "hand", { hand: value }),
    onSuccess: onUpdate,
  });
  const first = useMutation({
    mutationFn: (value: boolean) => roomAction(code, "first", { first: value }),
    onSuccess: onUpdate,
  });
  const error = hand.error ?? first.error;
  const otherChose = props.other && opening.chosen.includes(props.other.seat);

  return (
    <section aria-labelledby="opening-title" className="opening">
      <h2 id="opening-title">Quem começa?</h2>
      {opening.last && <p>{roundText(opening.last, me.seat, name)}</p>}
      {opening.chooser_seat === null ? (
        opening.hand ? (
          <p role="status">
            Você tirou {handName(opening.hand)}. Esperando {name}…
          </p>
        ) : (
          <>
            <p>{otherChose ? `${name} já escolheu. E você?` : "Pedra, papel ou tesoura?"}</p>
            <div className="hands" role="group" aria-label="Sua mão">
              {HANDS.map((item) => (
                <button
                  key={item.hand}
                  type="button"
                  disabled={hand.isPending}
                  onClick={() => hand.mutate(item.hand)}
                >
                  <span aria-hidden="true" className="hand-icon">
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              ))}
            </div>
          </>
        )
      ) : opening.chooser_seat === me.seat ? (
        <p className="actions">
          <button
            type="button"
            className="cta"
            disabled={first.isPending}
            onClick={() => first.mutate(true)}
          >
            Começar
          </button>
          <button type="button" disabled={first.isPending} onClick={() => first.mutate(false)}>
            Deixar {name} começar
          </button>
        </p>
      ) : (
        <p role="status">{name} está escolhendo quem começa…</p>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error.message}
        </p>
      )}
    </section>
  );
}

function Seat(props: { player: RoomPlayer; ownerId: number; onKick?: () => void }) {
  const { player } = props;
  const state = player.ready
    ? "Pronto"
    : player.deck_chosen
      ? "Deck escolhido"
      : "Escolhendo o deck";
  return (
    <li className={player.ready ? "seat ready" : "seat"}>
      {/* A inicial com o anel holográfico de quem está pronto (GXP-134). */}
      <span className="avatar-initial" aria-hidden="true">
        {player.nickname.slice(0, 1).toUpperCase()}
      </span>
      <strong>{player.nickname}</strong>
      {player.user_id === props.ownerId && <span className="badge">Criou a sala</span>}
      <span>{state}</span>
      {props.onKick && (
        <button type="button" className="danger" onClick={props.onKick}>
          Tirar da sala
        </button>
      )}
    </li>
  );
}
