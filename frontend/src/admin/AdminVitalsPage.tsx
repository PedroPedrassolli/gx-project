import { LoadError } from "../LoadError.tsx";
import { AdminNav } from "./AdminNav.tsx";
import { AdminOnly } from "./AdminOnly.tsx";
import { useVitals, type VitalRow } from "./api.ts";
import {
  VITALS,
  lcpParts,
  ttfbParts,
  vitalNavigations,
  vitalRating,
  vitalValue,
} from "./format.ts";
import { formatNumber } from "../format.ts";
import { Field } from "../Field.tsx";
import { useUrlFilters } from "./useUrlFilters.ts";

const PERIODS = { "": "Últimos 7 dias", "28": "Últimos 28 dias" };
const DEVICES = { mobile: "Celular", desktop: "Computador" };

export function AdminVitalsPage() {
  return (
    <AdminOnly title="Admin">
      <Vitals />
    </AdminOnly>
  );
}

function Vitals() {
  const { read, write } = useUrlFilters();
  const period = read("dias") === "28" ? "28" : "";
  const device = Object.hasOwn(DEVICES, read("aparelho")) ? read("aparelho") : "";
  const vitals = useVitals(period ? 28 : 7, device);

  return (
    <main className="page admin-page">
      <h1>Desempenho</h1>
      <AdminNav />
      <p className="hint">
        Medido nas visitas de verdade dos jogadores: 75% das visitas de cada tela ficaram neste
        valor ou abaixo. A meta é LCP até 2,5 s, INP até 200 ms e CLS até 0,1. A tela é a da entrada
        no site. As partes do TTFB e do LCP seguem a mesma conta; o elemento é o que mais apareceu.
      </p>
      <div className="admin-filters">
        <Field
          id="vitals-period"
          title="Período"
          options={PERIODS}
          all=""
          value={period}
          onChange={(value) => write("dias", value)}
        />
        <Field
          id="vitals-device"
          title="Aparelho"
          options={DEVICES}
          value={device}
          onChange={(value) => write("aparelho", value)}
        />
      </div>
      <LoadError what="as medidas de desempenho" query={vitals} />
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
      <VitalDetails row={row} />
    </li>
  );
}

function VitalDetails({ row }: { row: VitalRow }) {
  const details = [
    ["Como a página abriu", vitalNavigations(row.navigations)],
    ["TTFB por parte", ttfbParts(row.parts)],
    ["LCP por parte", lcpParts(row.parts)],
    ["Elemento do LCP", row.targets.lcp_target ?? ""],
    ["Elemento que mais pulou", row.targets.cls_target ?? ""],
  ].filter(([, value]) => value);
  if (details.length === 0) return null;
  return (
    <dl className="admin-vitals admin-vitals-details">
      {details.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
