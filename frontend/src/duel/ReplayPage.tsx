import { useEffect, useState } from "react";
import "./duel.css";
import { Link, useParams, useSearchParams } from "react-router";
import { ApiError } from "../api.ts";
import { useSession } from "../account/api.ts";
import { useMediaQuery } from "../catalog/useMediaQuery.ts";
import { NO_CARDS, NO_PACKS, useCatalog } from "../catalog/api.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { LoadError } from "../LoadError.tsx";
import { PageNotice } from "../PageNotice.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { useReplayTurn } from "./api.ts";
import { Board } from "./Board.tsx";
import { PhaseTrack } from "./PhaseTrack.tsx";
import { DuelDetail } from "./DuelDetail.tsx";
import { fieldCards } from "./overlay.ts";
import { withEngineCards } from "./engineCards.ts";
import { ChainStack } from "./ChainStack.tsx";
import { DuelLog } from "./DuelLog.tsx";

const NORMAL_STEP_MS = 1500;
const SPEEDS: [string, number][] = [
  ["Normal", NORMAL_STEP_MS],
  ["Rápida", NORMAL_STEP_MS / 2],
  ["Muito rápida", NORMAL_STEP_MS / 5],
];

export function ReplayPage() {
  const id = useParams().id ?? "";
  const side = useSearchParams()[0].get("lado");
  const session = useSession();
  const user = session.data?.user;
  const wide = useMediaQuery("(width >= 72rem)");
  const [turn, setTurn] = useState(1);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [stepMs, setStepMs] = useState(NORMAL_STEP_MS);
  const replay = useReplayTurn(id, turn, side, Boolean(user));
  const catalog = useCatalog();
  const [language] = useCardLanguage();
  const [selected, setSelected] = useState<number | null>(null);
  const packs = catalog.data?.packNames ?? NO_PACKS;

  const data = replay.data;
  const frames = data?.frames ?? [];
  const cards = withEngineCards(
    catalog.data?.byCode ?? NO_CARDS,
    (data?.frames ?? []).map((item) => item.view.cards),
  );
  const index = frame < 0 ? frames.length - 1 : Math.min(frame, frames.length - 1);
  const turns = data?.turns ?? 1;
  const atStart = turn === 1 && index <= 0;
  const atEnd = turn >= turns && index >= frames.length - 1;

  function next() {
    if (index < frames.length - 1) return setFrame(index + 1);
    if (turn < turns) {
      setTurn(turn + 1);
      return setFrame(0);
    }
    setPlaying(false);
  }

  function previous() {
    if (index > 0) return setFrame(index - 1);
    if (turn > 1) {
      setTurn(turn - 1);
      setFrame(-1);
    }
  }

  useEffect(() => {
    if (!playing || replay.isPlaceholderData) return;
    const timer = setTimeout(next, stepMs);
    return () => clearTimeout(timer);
  });

  if (session.isSuccess && !user) {
    return <SignInFirst title="Replay" reason="para ver o replay" />;
  }
  if (replay.error) {
    const status = replay.error instanceof ApiError ? replay.error.status : 0;
    const gone = status === 404;
    return (
      <PageNotice title="Replay">
        {gone && (
          <p role="alert">Este replay não existe mais: os replays ficam 7 dias e depois somem.</p>
        )}
        {status === 409 && <p role="alert">{replay.error.message}</p>}
        {!gone && status !== 409 && <LoadError what="o replay" query={replay} />}
        <p>
          {gone ? (
            <Link to="/replays">Ver os seus replays</Link>
          ) : (
            <Link to={`/duelo/${id}`}>Voltar para o duelo</Link>
          )}
        </p>
      </PageNotice>
    );
  }
  const current = frames[index];
  if (!data || !current) {
    return (
      <PageNotice title="Replay">
        <p role="status">Carregando o replay…</p>
      </PageNotice>
    );
  }

  const names = [0, 1].map(
    (team) => data.players.find((player) => player.team === team)?.nickname ?? "Duelista",
  );
  const boardProps = { view: current.view, names, cards, language, onCard: setSelected };
  return (
    <main className="page duel-page replay-page">
      <h1 className="visually-hidden">Replay do duelo de {names.join(" contra ")}</h1>
      <Board {...boardProps} track={!wide} />
      <div className="duel-status-area replay-controls">
        <p className="duel-status">
          Turno {turn} de {turns}
        </p>
        <p>
          Lance {index + 1} de {frames.length}
        </p>
        <p className="replay-buttons">
          <button type="button" className="secondary" disabled={atStart} onClick={previous}>
            Anterior
          </button>
          <button type="button" disabled={atEnd} onClick={() => setPlaying(!playing)}>
            {playing ? "Pausar" : "Reproduzir"}
          </button>
          <button type="button" className="secondary" disabled={atEnd} onClick={next}>
            Próximo
          </button>
        </p>
        <p className="replay-jump">
          <label htmlFor="replay-turn">Ir para o turno</label>
          <select
            id="replay-turn"
            value={turn}
            onChange={(event) => {
              setTurn(Number(event.target.value));
              setFrame(0);
            }}
          >
            {Array.from({ length: turns }, (_, item) => (
              <option key={item + 1} value={item + 1}>
                {item + 1}
              </option>
            ))}
          </select>
          <label htmlFor="replay-speed">Velocidade</label>
          <select
            id="replay-speed"
            value={stepMs}
            onChange={(event) => setStepMs(Number(event.target.value))}
          >
            {SPEEDS.map(([label, ms]) => (
              <option key={ms} value={ms}>
                {label}
              </option>
            ))}
          </select>
        </p>
        <p>
          <Link to={`/duelo/${id}`}>Voltar para o resultado</Link>
        </p>
      </div>
      <DuelDetail
        code={selected}
        cards={cards}
        packs={packs}
        field={fieldCards(selected, current.view.sides)}
        language={language}
        onClose={() => setSelected(null)}
      />
      <div className="duel-side">
        {wide && <PhaseTrack {...boardProps} slot={false} />}
        <ChainStack
          chain={current.view.chain ?? []}
          you={data.you}
          names={names}
          cards={cards}
          language={language}
        />
        <DuelLog
          events={frames.slice(0, index + 1).flatMap((item) => item.view.events ?? [])}
          you={data.you}
          names={names}
          cards={cards}
          language={language}
        />
      </div>
    </main>
  );
}
