import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router";
import { isConflict } from "../api.ts";
import { useSession } from "../account/api.ts";
import { useNewEras } from "../brand.ts";
import { eraLimitText, isEra, JOINED_ERAS, SPLIT_ERAS } from "../eras/eras.ts";
import { LoadError } from "../LoadError.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { createRoom, roomAction, useOpenRooms, type RoomFlags, type RoomOptions } from "./api.ts";
import { useMaintenance } from "../useMaintenance.ts";
import { CopyCode } from "./CopyCode.tsx";
import { LeaveRoomDialog } from "./LeaveRoomDialog.tsx";
import { RoomCard } from "./RoomCard.tsx";
import { DECISION_SECONDS, DUEL_MINUTES, decisionText, expiryText, fromSelect } from "./times.ts";
import { queryKeys } from "../queryKeys.ts";
import { BusyButton } from "../BusyButton.tsx";

const OPTIONS: { key: keyof RoomFlags; label: string }[] = [
  { key: "public", label: "Pública" },
  { key: "banlist", label: "Banlist" },
  { key: "destiny_draw", label: "Saque do Destino" },
];

export function RoomsPage() {
  const session = useSession();
  const user = session.data?.user;
  const navigate = useNavigate();
  const notice = (useLocation().state as { notice?: string } | null)?.notice;
  const [options, setOptions] = useState<RoomOptions>({
    public: true,
    banlist: true,
    destiny_draw: true,
    decision_seconds: 90,
    duel_minutes: 60,
    max_era: null,
  });
  const [code, setCode] = useState("");
  const [asking, setAsking] = useState(false);
  const roomsOff = useMaintenance("rooms");
  const newEras = useNewEras();
  const limits = (session.data?.dm_rooms ? SPLIT_ERAS : JOINED_ERAS).slice(0, -1);
  const client = useQueryClient();
  const rooms = useOpenRooms(Boolean(user));
  const mine = rooms.data?.mine;
  const create = useMutation({
    mutationFn: (replace: boolean) => createRoom(replace ? { ...options, replace } : options),
    onSuccess: (room) => {
      void client.invalidateQueries({ queryKey: queryKeys.session });
      void client.invalidateQueries({ queryKey: queryKeys.rooms });
      navigate(`/salas/${room.code}`);
    },
    onError: (error) => {
      if (isConflict(error)) {
        void client.invalidateQueries({ queryKey: queryKeys.session }).then(() => setAsking(true));
      }
    },
  });

  const leave = useMutation({
    mutationFn: (room: string) => roomAction(room, "leave"),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.session });
      void client.invalidateQueries({ queryKey: queryKeys.rooms });
    },
  });

  const createError = isConflict(create.error) ? null : create.error;

  function startCreate() {
    if (session.data?.room || session.data?.duel) setAsking(true);
    else create.mutate(false);
  }

  function enter(event: FormEvent) {
    event.preventDefault();
    navigate(`/salas/${code.trim().toUpperCase()}`);
  }

  if (session.isSuccess && !user) {
    return <SignInFirst title="Salas" reason="para jogar" />;
  }

  const lead = (
    <p className="lead">
      Sem ninguém para duelar agora? <Link to="/personagens">Duele contra os personagens</Link>.
    </p>
  );
  if (user && rooms.isPending) {
    return (
      <main className="page rooms-page">
        <h1>Salas</h1>
        {notice && <p role="status">{notice}</p>}
        {lead}
        <p role="status">Carregando as salas…</p>
      </main>
    );
  }

  return (
    <main className="page rooms-page">
      <h1>Salas</h1>
      {notice && <p role="status">{notice}</p>}
      {lead}
      {mine && (
        <section aria-labelledby="mine-title" className="my-room">
          <div>
            <h2 id="mine-title">Sua sala</h2>
            <p className="my-room-lead">
              {mine.status === "dueling"
                ? "Sua sala está em duelo."
                : "Sua sala está aberta. Mande o código:"}
            </p>
            <p className="my-room-code">{mine.code}</p>
            <ul className="room-chips" aria-label="Sala">
              <li>{mine.public ? "Pública" : "Privada"}</li>
              <li>{mine.status === "dueling" ? "Em duelo" : "Esperando"}</li>
              <li>
                {mine.players.length} de {mine.seats}
              </li>
            </ul>
            <p>{mine.players.map((player) => player.nickname).join(" e ")}</p>
            {mine.expires_at && <p className="hint">{expiryText(mine.expires_at)}</p>}
          </div>
          <div>
            <Link className="cta" to={`/salas/${mine.code}`}>
              Voltar para a sala
            </Link>
            <div className="my-room-tools">
              <CopyCode code={mine.code} />
              {mine.status !== "dueling" && (
                <BusyButton
                  type="button"
                  className="secondary"
                  busy={leave.isPending}
                  onClick={() => leave.mutate(mine.code)}
                >
                  {mine.owner_id === user?.id ? "Fechar a sala" : "Sair da sala"}
                </BusyButton>
              )}
            </div>
          </div>
          {leave.error && (
            <p role="alert" className="form-error">
              {leave.error.message}
            </p>
          )}
        </section>
      )}

      <div className="rooms-layout">
        <section aria-labelledby="create-title" className="rooms-create">
          <h2 id="create-title">Criar sala</h2>
          {roomsOff ? (
            <p role="status">Em manutenção. {roomsOff}</p>
          ) : (
            <>
              <fieldset className="room-create">
                <legend>Opções</legend>
                {OPTIONS.map(({ key, label }) => (
                  <label key={key} className="choice">
                    <input
                      type="checkbox"
                      checked={options[key]}
                      onChange={(event) => setOptions({ ...options, [key]: event.target.checked })}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <div className="room-times">
                <div className="field">
                  <label htmlFor="room-decision">Tempo de resposta</label>
                  <select
                    id="room-decision"
                    value={options.decision_seconds ?? ""}
                    onChange={(event) =>
                      setOptions({ ...options, decision_seconds: fromSelect(event.target.value) })
                    }
                  >
                    {DECISION_SECONDS.map((seconds) => (
                      <option key={seconds} value={seconds}>
                        {decisionText(seconds)}
                      </option>
                    ))}
                    <option value="">Sem limite</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="room-duel">Tempo do duelo</label>
                  <select
                    id="room-duel"
                    value={options.duel_minutes ?? ""}
                    onChange={(event) =>
                      setOptions({ ...options, duel_minutes: fromSelect(event.target.value) })
                    }
                  >
                    {DUEL_MINUTES.map((minutes) => (
                      <option key={minutes} value={minutes}>
                        {minutes} min
                      </option>
                    ))}
                    <option value="">Sem limite</option>
                  </select>
                </div>
                {newEras && (
                  <div className="field wide">
                    <label htmlFor="room-era">Limite de época</label>
                    <select
                      id="room-era"
                      value={options.max_era ?? ""}
                      onChange={(event) =>
                        setOptions({
                          ...options,
                          max_era: isEra(event.target.value) ? event.target.value : null,
                        })
                      }
                    >
                      {limits.map((era) => (
                        <option key={era.id} value={era.id}>
                          {eraLimitText(era.id)}
                        </option>
                      ))}
                      <option value="">Sem limite</option>
                    </select>
                  </div>
                )}
              </div>
              <p className="hint">
                A pública aparece em “Salas abertas” para qualquer um entrar; a privada, só com o
                código. A banlist é a do jogo. Quem deixa o tempo de resposta passar perde o duelo;
                quando o tempo do duelo acaba, ganha quem tem mais PV.
                {newEras &&
                  " O limite de época vale para os dois: conta a carta mais nova do Main e do Extra."}
              </p>
              <p className="actions">
                <BusyButton
                  type="button"
                  className="cta"
                  busy={create.isPending}
                  onClick={startCreate}
                >
                  Criar sala
                </BusyButton>
                {createError && !asking && (
                  <span role="alert" className="form-error">
                    {createError.message}
                  </span>
                )}
              </p>
            </>
          )}
        </section>
        <section aria-labelledby="code-title" className="rooms-code">
          <h2 id="code-title">Entrar com o código</h2>
          <form className="code-form" onSubmit={enter}>
            <label htmlFor="room-code">Código da sala</label>
            <input
              id="room-code"
              type="text"
              required
              minLength={6}
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
            <button type="submit">Ir para a sala</button>
          </form>
        </section>
      </div>

      <section aria-labelledby="open-title" className="rooms-open">
        <h2 id="open-title">Salas abertas</h2>
        <LoadError what="as salas" query={rooms} />
        {rooms.data && rooms.data.open.length === 0 && (
          <p>Nenhuma sala aberta agora. Crie uma e mande o código para um amigo.</p>
        )}
        <ul className="room-cards">
          {rooms.data?.open.map((room) => (
            <RoomCard key={room.code} room={room} />
          ))}
        </ul>
      </section>

      {asking && (
        <LeaveRoomDialog
          then="criar outra"
          confirm="criar"
          pending={create.isPending}
          error={createError}
          onConfirm={() => create.mutate(true)}
          onClose={() => setAsking(false)}
        />
      )}
    </main>
  );
}
