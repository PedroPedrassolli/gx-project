import { useState, useId } from "react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "react-router";
import { ApiError } from "../api.ts";
import { LoadError } from "../LoadError.tsx";
import { PageNotice } from "../PageNotice.tsx";
import { reasonLabel } from "../report/reasons.ts";
import { AdminOnly } from "./AdminOnly.tsx";
import { AdminNav } from "./AdminNav.tsx";
import { useBugReport, type BugReportDetail, updateBugReport, type ReportState } from "./api.ts";
import { moment } from "../dates.ts";
import { issueMarkdown, STATES, reportChange } from "./format.ts";
import { queryKeys } from "../queryKeys.ts";
import { BusyButton } from "../BusyButton.tsx";

const ADMIN_NOTE_LIMIT = 2000;

export function AdminReportPage() {
  return (
    <AdminOnly title="Admin">
      <ReportLoader />
    </AdminOnly>
  );
}

function ReportLoader() {
  const id = useParams().id ?? "";
  const report = useBugReport(id);
  if (report.error instanceof ApiError && report.error.status === 404) {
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
        <LoadError what="o report" query={report} />
        {!report.isError && <p role="status">Carregando o report…</p>}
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
      client.setQueryData(queryKeys.admin.report(String(report.id)), saved);
      void client.invalidateQueries({ queryKey: queryKeys.admin.reports });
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
            <BusyButton type="submit" className="cta" busy={save.isPending}>
              Salvar
            </BusyButton>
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
    ["Motivo sem tempo real", context.realtime_issue],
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
