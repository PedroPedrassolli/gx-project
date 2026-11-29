import { Link, useSearchParams } from "react-router";
import { moment } from "../admin/format.ts";
import { useSession } from "../account/session.ts";
import { imageUrl } from "../catalog/cards.ts";
import { SignInFirst } from "../PageNotice.tsx";
import { usePageTitle } from "../pageTitle.ts";
import {
  duration,
  ending,
  RESULTS,
  useMatchList,
  type Against,
  type MatchSummary,
} from "./replays.ts";

const FILTERS: [Against, string][] = [
  ["", "Todos"],
  ["player", "Contra jogadores"],
  ["character", "Contra personagens"],
];

export function ReplaysPage() {
  usePageTitle("Replays");
  const session = useSession();
  const [params, setParams] = useSearchParams();
  const asked = params.get("contra");
  const against = FILTERS.find(([value]) => value === asked)?.[0] ?? "";
  if (session.isSuccess && !session.data.user) {
    return <SignInFirst title="Replays" reason="para ver os seus duelos" />;
  }
  return (
    <main className="page replays-page">
      <h1>Replays</h1>
      <ReplayList
        against={against}
        onFilter={(value) => setParams(value ? { contra: value } : {})}
        enabled={Boolean(session.data?.user)}
      />
    </main>
  );
}

function ReplayList(props: {
  against: Against;
  onFilter: (value: Against) => void;
  enabled: boolean;
}) {
  const list = useMatchList(props.against, props.enabled);
  const pages = list.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.data);
  const days = pages[0]?.meta.keep_days ?? 7;
  return (
    <>
      <p>
        Os seus duelos dos últimos {days} dias. Os replays ficam {days} dias e depois somem.
      </p>
      <div className="replay-filters" role="group" aria-label="Mostrar">
        {FILTERS.map(([value, label]) => (
          <button
            key={label}
            type="button"
            className="secondary"
            aria-pressed={props.against === value}
            onClick={() => props.onFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {list.isError && (
        <p role="alert" className="form-error">
          {list.error.message}
        </p>
      )}
      {list.isSuccess && rows.length === 0 && (
        <p>
          Nenhum duelo aqui nos últimos {days} dias. <Link to="/jogar">Jogar um duelo</Link>
        </p>
      )}
      <ul className="replay-list">
        {rows.map((match) => (
          <ReplayRow key={match.id} match={match} />
        ))}
      </ul>
      {list.hasNextPage && (
        <p className="actions">
          <button
            type="button"
            className="secondary"
            disabled={list.isFetchingNextPage}
            onClick={() => list.fetchNextPage()}
          >
            Carregar mais
          </button>
        </p>
      )}
    </>
  );
}

function ReplayRow({ match }: { match: MatchSummary }) {
  const { opponent } = match;
  const facts = [
    ending(match.finish_reason),
    moment(match.finished_at),
    duration(match.seconds),
    match.deck && `deck ${match.deck}`,
    match.dp !== null && `${match.dp > 0 ? "+" : ""}${match.dp.toLocaleString("pt-BR")} DP`,
  ].filter(Boolean);
  return (
    <li className={`replay-row replay-${match.result}`}>
      {opponent.image ? (
        <img src={imageUrl(opponent.image, "p")} alt="" width={56} height={82} />
      ) : (
        <span className="avatar-initial" aria-hidden="true">
          {opponent.nickname.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div>
        <p className="replay-title">
          <strong>{RESULTS[match.result]}</strong> contra {opponent.nickname}
        </p>
        <ul className="replay-facts hint">
          {facts.map((fact) => (
            <li key={String(fact)}>{fact}</li>
          ))}
        </ul>
      </div>
      <Link className="cta secondary" to={`/duelo/${match.id}/replay`}>
        Ver replay<span className="visually-hidden"> contra {opponent.nickname}</span>
      </Link>
    </li>
  );
}
