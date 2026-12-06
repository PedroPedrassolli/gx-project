import { useSearchParams } from "react-router";
import { LoadError } from "../PageNotice.tsx";
import { AdminNav, AdminOnly } from "./AdminPages.tsx";
import { useVitals, type VitalRow } from "./api.ts";
import { VITALS, vitalRating, vitalValue } from "./format.ts";
import { formatNumber } from "../format.ts";

const PERIODS = [
  ["7", "Últimos 7 dias"],
  ["28", "Últimos 28 dias"],
];

const DEVICES = [
  ["", "Todos"],
  ["mobile", "Celular"],
  ["desktop", "Computador"],
];

export function AdminVitalsPage() {
  return (
    <AdminOnly title="Admin">
      <Vitals />
    </AdminOnly>
  );
}

function Vitals() {
  const [params, setParams] = useSearchParams();
  const days = params.get("dias") === "28" ? 28 : 7;
  const device = DEVICES.some(([value]) => value && value === params.get("aparelho"))
    ? (params.get("aparelho") ?? "")
    : "";
  const vitals = useVitals(days, device);
  const choose = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(params);
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next);
  };

  return (
    <main className="page admin-page">
      <h1>Desempenho</h1>
      <AdminNav />
      <p className="hint">
        Medido nas visitas de verdade dos jogadores: 75% das visitas de cada tela ficaram neste
        valor ou abaixo. A meta é LCP até 2,5 s, INP até 200 ms e CLS até 0,1. A tela é a da entrada
        no site.
      </p>
      <div className="admin-filters">
        <div className="field">
          <label htmlFor="vitals-period">Período</label>
          <select
            id="vitals-period"
            value={String(days)}
            onChange={(event) => choose("dias", event.target.value, "7")}
          >
            {PERIODS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="vitals-device">Aparelho</label>
          <select
            id="vitals-device"
            value={device}
            onChange={(event) => choose("aparelho", event.target.value, "")}
          >
            {DEVICES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {vitals.isError && (
        <LoadError
          what="as medidas de desempenho"
          error={vitals.error}
          onRetry={() => void vitals.refetch()}
        />
      )}
      {vitals.isPending && <p role="status">Carregando…</p>}
      {vitals.data?.length === 0 && <p>Nenhuma visita medida nesse período.</p>}
      {vitals.data && vitals.data.length > 0 && (
        <ul className="admin-list">
          {vitals.data.map((row) => (
            <VitalItem key={row.route} row={row} />
          ))}
        </ul>
      )}
    </main>
  );
}

function VitalItem({ row }: { row: VitalRow }) {
  return (
    <li>
      <h2>{row.route}</h2>
      <p>
        {formatNumber(row.visits)} {row.visits === 1 ? "visita" : "visitas"}
      </p>
      <dl className="admin-vitals">
        {VITALS.map(([metric, label]) => {
          const { p75, count } = row.metrics[metric];
          return (
            <div key={metric}>
              <dt>{label}</dt>
              <dd>
                {p75 === null
                  ? "sem medida"
                  : `${vitalValue(metric, p75)}, ${vitalRating(metric, p75)} (${formatNumber(count)} ${count === 1 ? "medida" : "medidas"})`}
              </dd>
            </div>
          );
        })}
      </dl>
    </li>
  );
}
