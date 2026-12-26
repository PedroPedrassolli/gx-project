import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { ApiError, isConflict } from "../api.ts";
import { AvatarBadge } from "../account/AvatarBadge.tsx";
import { useSession } from "../account/api.ts";
import { catalogQuery } from "../catalog/api.ts";
import { useDecks } from "../decks/api.ts";
import { LoadError } from "../LoadError.tsx";
import { PageNotice } from "../PageNotice.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { useRealtime } from "../realtime/useRealtime.ts";
import { roomAction, useRoom, type Hand, type Opening, type Room, type RoomPlayer } from "./api.ts";
import { CopyCode } from "./CopyCode.tsx";
import { LeaveRoomDialog } from "./LeaveRoomDialog.tsx";
import { HANDS, handName, roundText } from "./opening.ts";
import { decisionChip, duelChip, expiryText } from "./times.ts";
import { preloadDuelPage } from "../duel/preload.ts";
import { queryKeys } from "../queryKeys.ts";
import { eraLimitText } from "../eras/eras.ts";
import { RoomDeck } from "./RoomDeck.tsx";
import { BusyButton } from "../BusyButton.tsx";

export function RoomPage() {
  const code = (useParams().code ?? "").toUpperCase();
  return <WaitingRoom key={code} code={code} />;
}

function WaitingRoom({ code }: { code: string }) {
  const session = useSession();
  const user = session.data?.user;
  const client = useQueryClient();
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
    if ((data as { code?: string } | null)?.code !== code) return;
    if (event === "room.updated") client.setQueryData(queryKeys.room(code), data as Room);
    if (event === "match.started") navigate(`/duelo/${(data as { match_id: number }).match_id}`);
    if (event === "room.closed") leaveTo("O dono fechou a sala.");
    if (event === "room.kicked") leaveTo("Quem criou a sala tirou você dela.");
  });
  const room = useRoom(code, mode, Boolean(user));
  const decks = useDecks(Boolean(user));
  const [asking, setAsking] = useState(false);

  const update = (data: Room | undefined) => {
    if (!data) return;
    void client.cancelQueries({ queryKey: queryKeys.room(code) });
    client.setQueryData(queryKeys.room(code), data);
  };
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
        {gone ? (
          <p role="alert">Não achamos esta sala. Confira o código ou crie outra.</p>
        ) : (
          <LoadError what="a sala" query={room} />
        )}
        <p>
          <Link to="/salas">Ver as salas</Link>
        </p>
      </PageNotice>
    );
  }
  if (!room.data || !user || decks.isPending) {
    return (
      <PageNotice title={`Sala ${code}`}>
        <p role="status">Carregando a sala…</p>
      </PageNotice>
    );
  }

  const data = room.data;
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
  const limit = data.max_era;
  const full = data.players.length >= data.seats;

  function startJoin() {
    if (session.data?.room || session.data?.duel) setAsking(true);
    else join.mutate(false);
  }

  return (
    <main className="page room-page">
      <h1>Sala {code}</h1>
      <p className="room-options">
        <span>{data.public ? "Pública" : "Privada"}</span>
        {limit && <span className="era-limit">{eraLimitText(limit)}</span>}
        <span>{data.banlist ? "Banlist do jogo" : "Sem banlist"}</span>
        <span>{data.destiny_draw ? "Saque do Destino ligado" : "Saque do Destino desligado"}</span>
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
              kicking={kick.isPending && kick.variables === player.user_id}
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
        <RoomDeck
          room={data}
          me={me}
          leaving={leave.isPending}
          onLeave={() => leave.mutate()}
          onUpdate={update}
        />
      ) : (
        <p className="actions">
          <BusyButton
            type="button"
            className="cta"
            busy={join.isPending}
            disabled={full}
            aria-describedby={full ? "join-reason" : undefined}
            onClick={startJoin}
          >
            Entrar na sala
          </BusyButton>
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
                <BusyButton
                  key={item.hand}
                  type="button"
                  busy={hand.isPending && hand.variables === item.hand}
                  disabled={hand.isPending}
                  onClick={() => hand.mutate(item.hand)}
                >
                  <span aria-hidden="true" className="hand-icon">
                    {item.icon}
                  </span>
                  {item.label}
                </BusyButton>
              ))}
            </div>
          </>
        )
      ) : opening.chooser_seat === me.seat ? (
        <p className="actions">
          <BusyButton
            type="button"
            className="cta"
            busy={first.isPending && first.variables}
            disabled={first.isPending}
            onClick={() => first.mutate(true)}
          >
            Começar
          </BusyButton>
          <BusyButton
            type="button"
            busy={first.isPending && !first.variables}
            disabled={first.isPending}
            onClick={() => first.mutate(false)}
          >
            Deixar {name} começar
          </BusyButton>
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

function Seat(props: {
  player: RoomPlayer;
  ownerId: number;
  kicking: boolean;
  onKick?: () => void;
}) {
  const { player } = props;
  const state = player.ready
    ? "Pronto"
    : player.deck_chosen
      ? "Deck escolhido"
      : "Escolhendo o deck";
  return (
    <li className={player.ready ? "seat ready" : "seat"}>
      <AvatarBadge nickname={player.nickname} avatar={player.avatar} />
      <strong>{player.nickname}</strong>
      {player.user_id === props.ownerId && <span className="badge">Criou a sala</span>}
      <span>{state}</span>
      {props.onKick && (
        <BusyButton type="button" className="danger" busy={props.kicking} onClick={props.onKick}>
          Tirar da sala
        </BusyButton>
      )}
    </li>
  );
}
