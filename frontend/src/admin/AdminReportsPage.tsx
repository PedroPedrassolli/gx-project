import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { LoadError, PageNotice } from "../PageNotice.tsx";
import { usePageTitle } from "../pageTitle.ts";
import { REASONS, reasonLabel } from "../report/reasons.ts";
import { AdminNav, AdminOnly } from "./AdminPages.tsx";
import {
  bugReportKey,
  updateBugReport,
  useBugReport,
  useBugReports,
  type BugReport,
  type BugReportDetail,
  type ReportState,
} from "./api.ts";
import { moment } from "../dates.ts";
import { issueMarkdown, reportChange, STATES } from "./format.ts";

const ADMIN_NOTE_LIMIT = 2000;

export function AdminReportsPage() {
  usePageTitle("Admin: reports");
  return (
    <AdminOnly title="Admin">
      <ReportList />
    </AdminOnly>
  );
}

export function AdminReportPage() {
  usePageTitle("Admin: report");
  return (
    <AdminOnly title="Admin">
      <ReportLoader />
    </AdminOnly>
  );
}

function ReportList() {
  const [params, setParams] = useSearchParams();
  const filters = {
    state: params.get("estado") ?? "",
    reason: params.get("motivo") ?? "",
    card_id: params.get("carta") ?? "",
    from: params.get("de") ?? "",
    to: params.get("ate") ?? "",
  };
  const reports = useBugReports(filters);
  const pages = reports.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.data);
  const counts = pages[0]?.meta.counts;
  const filter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };

  return (
    <main className="page admin-page">
      <h1>Reports de problema</h1>
      <AdminNav />
      <div className="admin-filters">
        <div className="field">
          <label htmlFor="report-state">Estado</label>
          <select
            id="report-state"
            value={filters.state}
            onChange={(event) => filter("estado", event.target.value)}
          >
            <option value="">Todos</option>
            {Object.entries(STATES).map(([value, label]) => (
              <option key={value} value={value}>
                {counts ? `${label} (${counts[value as ReportState]})` : label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="report-reason">Motivo</label>
          <select
            id="report-reason"
            value={filters.reason}
            onChange={(event) => filter("motivo", event.target.value)}
          >
            <option value="">Todos</option>
            {REASONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="report-from">De</label>
          <input
            id="report-from"
            type="date"
            value={filters.from}
            onChange={(event) => filter("de", event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="report-to">Até</label>
          <input
            id="report-to"
            type="date"
            value={filters.to}
            onChange={(event) => filter("ate", event.target.value)}
          />
        </div>
        {filters.card_id && (
          <button type="button" className="secondary" onClick={() => filter("carta", "")}>
            Ver de todas as cartas
          </button>
        )}
      </div>
      {reports.isError && (
        <LoadError what="os reports" error={reports.error} onRetry={() => void reports.refetch()} />
      )}
      {reports.isSuccess && rows.length === 0 && <p>Nenhum report com estes filtros.</p>}
      <ul className="admin-rows">
        {rows.map((report) => (
          <ReportRow
            key={report.id}
            report={report}
            onCard={(card) => filter("carta", String(card))}
          />
        ))}
      </ul>
      {reports.hasNextPage && (
        <p className="actions">
          <button
            type="button"
            className="secondary"
            disabled={reports.isFetchingNextPage}
            onClick={() => reports.fetchNextPage()}
          >
            Carregar mais
          </button>
        </p>
      )}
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

function ReportLoader() {
  const id = useParams().id ?? "";
  const report = useBugReport(id);
  if (report.isError) {
    return (
      <PageNotice title={`Report nº ${id}`}>
        <p role="alert">Não achamos este report.</p>
        <p>
          <Link to="/admin/reports">Voltar para os reports</Link>
        </p>
      </PageNotice>
    );
  }
  if (!report.data) {
    return (
      <PageNotice title={`Report nº ${id}`}>
        <p role="status">Carregando o report…</p>
      </PageNotice>
    );
  }
  return <ReportView key={report.data.id} report={report.data} />;
}

function ReportView({ report }: { report: BugReportDetail }) {
  const client = useQueryClient();
  const [state, setState] = useState(report.state);
  const [note, setNote] = useState(report.admin_note);
  const [copy, setCopy] = useState<"done" | "failed" | null>(null);
  const noteId = useId();
  const save = useMutation({
    mutationFn: () => updateBugReport(report.id, { state, admin_note: note }),
    onSuccess: (saved) => {
      client.setQueryData(bugReportKey(String(report.id)), saved);
      void client.invalidateQueries({ queryKey: ["admin", "bug_reports"] });
    },
  });
  const markdown = issueMarkdown(report, location.origin);
  const copyIssue = () =>
    navigator.clipboard.writeText(markdown).then(
      () => setCopy("done"),
      () => setCopy("failed"),
    );
  const { match, card, user } = report;

  return (
    <main className="page admin-page">
      <AdminNav />
      <h1>Report nº {report.id}</h1>
      <p>
        {reasonLabel(report.reason)}, enviado em {moment(report.created_at)} por{" "}
        {user ? (
          <Link to={`/admin/jogadores/${user.id}`}>{user.nickname}</Link>
        ) : (
          "alguém sem login"
        )}
        .
      </p>
      <p className="report-note">{report.note || "Sem texto."}</p>
      <ul className="report-places">
        {card && (
          <li>
            Carta: <Link to={`/cartas?carta=${card.id}`}>{card.name}</Link>
          </li>
        )}
        {match && (
          <li>
            <Link
              to={`/duelo/${match.id}/replay${match.team === null ? "" : `?lado=${match.team}`}`}
            >
              Replay da partida {match.id}
            </Link>
          </li>
        )}
      </ul>

      <section className="admin-sections" aria-labelledby="report-triage">
        <h2 id="report-triage">Triagem</h2>
        <form
          className="form report-triage"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="form-field">
            <label htmlFor="report-new-state">Estado</label>
            <select
              id="report-new-state"
              value={state}
              onChange={(event) => setState(event.target.value as ReportState)}
            >
              {Object.entries(STATES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor={noteId}>Nota interna</label>
            <textarea
              id={noteId}
              rows={3}
              maxLength={ADMIN_NOTE_LIMIT}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          {save.isError && (
            <p role="alert" className="form-error">
              {save.error.message}
            </p>
          )}
          {save.isSuccess && <p role="status">Salvo.</p>}
          <p className="actions">
            <button type="submit" className="cta" disabled={save.isPending}>
              Salvar
            </button>
            <button type="button" className="secondary" onClick={copyIssue}>
              Copiar como issue
            </button>
          </p>
          {copy === "done" && <p role="status">Copiado. Cole no GitHub ou no Jira.</p>}
        </form>
        {copy === "failed" && (
          <div className="form-field">
            <label htmlFor="report-issue">Não deu para copiar sozinho. Copie daqui:</label>
            <textarea id="report-issue" rows={8} readOnly value={markdown} />
          </div>
        )}
      </section>

      <ReportContextView report={report} />

      <section className="admin-sections" aria-labelledby="report-history">
        <h2 id="report-history">Histórico</h2>
        {report.history.length === 0 ? (
          <p>Ninguém mexeu neste report ainda.</p>
        ) : (
          <ul className="admin-rows">
            {report.history.map((item, index) => (
              <li key={index}>
                <span>{reportChange(item.before, item.after)}</span>
                <span className="hint">
                  {item.admin ? `Por ${item.admin}` : "Por um admin que saiu"}, em{" "}
                  {moment(item.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

const yesOrNo = (value: boolean | undefined) =>
  value === undefined ? undefined : value ? "Sim" : "Não";

function ReportContextView({ report }: { report: BugReportDetail }) {
  const context = report.context;
  const facts: [string, string | undefined][] = [
    ["Tela", context.screen],
    ["Rota", context.route],
    ["Versão do app", context.app_version],
    ["Navegador", context.browser],
    ["Sistema", context.os],
    ["Tamanho da tela", context.viewport],
    ["Instalado", yesOrNo(context.installed)],
    ["Idioma das cartas", context.language],
    ["Animações", context.animations],
    ["Modo da corrente", context.chain_mode],
    ["Tempo real", yesOrNo(context.realtime)],
    ["Versão do catálogo", context.catalog_version],
    ["Navegador completo", report.user_agent || undefined],
    ["Id do pedido do report", report.request_id || undefined],
  ];
  const failed = context.failed_requests ?? [];
  const errors = context.console_errors ?? [];
  const duel = context.duel;

  return (
    <section className="admin-sections" aria-labelledby="report-context">
      <h2 id="report-context">O que veio junto</h2>
      <dl className="report-facts">
        {facts
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      {duel && (
        <>
          <h3>Duelo</h3>
          <p>
            Partida {duel.match_id}, seq {duel.seq}, turno {duel.turn}, fase {duel.phase ?? "?"},
            pergunta {duel.prompt ?? "nenhuma"}.
          </p>
          {duel.events.length > 0 && (
            <p className="hint">Últimos eventos: {duel.events.join(", ")}</p>
          )}
        </>
      )}
      {context.error && (
        <>
          <h3>Erro da tela</h3>
          <p>{context.error.message}</p>
          {context.error.stack && <pre className="report-stack">{context.error.stack}</pre>}
        </>
      )}
      {failed.length > 0 && (
        <>
          <h3>Pedidos que falharam</h3>
          <ul className="admin-rows">
            {failed.map((item, index) => (
              <li key={index}>
                <span>
                  {item.method} {item.path}: {item.status} {item.message}
                </span>
                <span className="hint">
                  {item.request_id ? `Id ${item.request_id}, ` : ""}em {moment(item.at)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {errors.length > 0 && (
        <>
          <h3>Erros do console</h3>
          <ul className="admin-rows">
            {errors.map((item, index) => (
              <li key={index}>
                <span>{item.message}</span>
                <span className="hint">Em {moment(item.at)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
