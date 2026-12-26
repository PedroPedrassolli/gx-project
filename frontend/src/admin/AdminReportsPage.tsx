import { Link } from "react-router";
import { LoadError } from "../LoadError.tsx";
import { REASONS, reasonLabel } from "../report/reasons.ts";
import { AdminOnly } from "./AdminOnly.tsx";
import { AdminNav } from "./AdminNav.tsx";
import { useBugReports, type ReportState, type BugReport } from "./api.ts";
import { moment } from "../dates.ts";
import { STATES } from "./format.ts";
import { Field } from "../Field.tsx";
import { MoreButton } from "../MoreButton.tsx";
import { useUrlFilters } from "./useUrlFilters.ts";

export function AdminReportsPage() {
  return (
    <AdminOnly title="Admin">
      <ReportList />
    </AdminOnly>
  );
}

function ReportList() {
  const { read, write } = useUrlFilters();
  const filters = {
    state: read("estado"),
    reason: read("motivo"),
    card_id: read("carta"),
    from: read("de"),
    to: read("ate"),
  };
  const reports = useBugReports(filters);
  const pages = reports.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.data);
  const counts = pages[0]?.meta.counts;
  const states = Object.fromEntries(
    Object.entries(STATES).map(([state, label]) => [
      state,
      counts ? `${label} (${counts[state as ReportState]})` : label,
    ]),
  );

  return (
    <main className="page admin-page">
      <h1>Reports de problema</h1>
      <AdminNav />
      <div className="admin-filters">
        <Field
          id="report-state"
          title="Estado"
          options={states}
          value={filters.state}
          onChange={(value) => write("estado", value)}
        />
        <Field
          id="report-reason"
          title="Motivo"
          options={Object.fromEntries(REASONS)}
          value={filters.reason}
          onChange={(value) => write("motivo", value)}
        />
        <Field
          id="report-from"
          title="De"
          date
          value={filters.from}
          onChange={(value) => write("de", value)}
        />
        <Field
          id="report-to"
          title="Até"
          date
          value={filters.to}
          onChange={(value) => write("ate", value)}
        />
        {filters.card_id && (
          <button type="button" className="secondary" onClick={() => write("carta", "")}>
            Ver de todas as cartas
          </button>
        )}
      </div>
      <LoadError what="os reports" query={reports} />
      {reports.isSuccess && rows.length === 0 && <p>Nenhum report com estes filtros.</p>}
      <ul className="admin-rows">
        {rows.map((report) => (
          <ReportRow
            key={report.id}
            report={report}
            onCard={(card) => write("carta", String(card))}
          />
        ))}
      </ul>
      <MoreButton list={reports} />
    </main>
  );
}

function ReportRow(props: { report: BugReport; onCard: (card: number) => void }) {
  const { report } = props;
  const card = report.card;
  return (
    <li>
      <span>
        <Link to={`/admin/reports/${report.id}`}>
          <strong>Report nº {report.id}</strong>
        </Link>
        : {reasonLabel(report.reason)} ({STATES[report.state]})
      </span>
      {report.note && <span className="report-note-line">{report.note}</span>}
      <span className="hint">
        {report.user ? (
          <Link to={`/admin/jogadores/${report.user.id}`}>{report.user.nickname}</Link>
        ) : (
          "Sem login"
        )}
        , em {moment(report.created_at)}
        {report.route && `, na tela ${report.route}`}
      </span>
      {card && (
        <button type="button" className="report-link" onClick={() => props.onCard(card.id)}>
          Ver os reports de {card.name}
        </button>
      )}
    </li>
  );
}
