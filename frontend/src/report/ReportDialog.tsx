import { useEffect, useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ApiError, request } from "../api.ts";
import { sentence } from "../account/TextField.tsx";
import { PlainDialog } from "../PlainDialog.tsx";
import { currentContext } from "./collect.ts";
import { closeReport, useReportRequest, type ReportedCard, type ReportRequest } from "./store.ts";

export const REASONS = [
  ["card_rules", "Carta com efeito ou regra errada"],
  ["card_text", "Texto ou tradução errada"],
  ["card_image", "Imagem da carta errada ou faltando"],
  ["screen", "Tela quebrada ou difícil de usar"],
  ["error", "Erro ou travou"],
  ["duel", "Algo estranho no duelo"],
  ["other", "Outro"],
] as const;

type Reason = (typeof REASONS)[number][0];
type Draft = { reason: Reason | ""; note: string; card?: ReportedCard };

export const NOTE_LIMIT = 1000;
const DRAFT_KEY = "gx-report-rascunho";

function readDraft(): Draft | undefined {
  try {
    const saved = localStorage.getItem(DRAFT_KEY);
    return saved ? (JSON.parse(saved) as Draft) : undefined;
  } catch {
    return undefined;
  }
}

function keepDraft(draft: Draft | undefined) {
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    return;
  }
}

function startingDraft(report: ReportRequest): Draft {
  if (report.crash) return { reason: "error", note: "" };
  const saved = readDraft();
  if (report.card) {
    const note = saved?.card?.id === report.card.id ? saved.note : "";
    return { reason: "card_rules", note, card: report.card };
  }
  return saved ?? { reason: "", note: "" };
}

const lostConnection = (error: unknown) => Boolean(error) && !(error instanceof ApiError);

export function ReportRoot() {
  const report = useReportRequest();
  return report && <ReportDialog report={report} />;
}

function ReportDialog({ report }: { report: ReportRequest }) {
  const [draft] = useState(() => startingDraft(report));
  const [context] = useState(() => currentContext(report.crash));
  const [reason, setReason] = useState(draft.reason);
  const [note, setNote] = useState(draft.note);
  const card = draft.card;
  const send = useMutation({
    mutationFn: () =>
      request<{ data: { id: number } }>("POST", "/api/bug_reports", {
        reason,
        note,
        card_id: card?.id,
        context,
      }),
    onSuccess: () => keepDraft(undefined),
    onError: (error) => {
      if (lostConnection(error)) keepDraft({ reason, note, card });
    },
  });
  const offline = lostConnection(send.error);
  const retry = send.mutate;

  useEffect(() => {
    if (!offline) return;
    const sendAgain = () => retry();
    addEventListener("online", sendAgain);
    return () => removeEventListener("online", sendAgain);
  }, [offline, retry]);

  const noteId = useId();
  const fields = send.error instanceof ApiError ? send.error.fields : {};
  const noteErrors = fields.note ?? [];
  const otherErrors = [...(fields.reason ?? []), ...(fields.card ?? []), ...(fields.context ?? [])];

  return (
    <PlainDialog
      id="report-title"
      title={card ? "Reportar problema nesta carta" : "Reportar problema"}
      open
      onClose={closeReport}
    >
      {send.isSuccess ? (
        <div className="report-done" role="status">
          <p className="report-number">Recebido! Report nº {send.data.data.id}.</p>
          <p>Obrigado por avisar. O número ajuda a achar o seu report se você falar dele depois.</p>
        </div>
      ) : (
        <form
          className="form report-form"
          onSubmit={(event) => {
            event.preventDefault();
            send.mutate();
          }}
        >
          {card && (
            <p className="report-card">
              Carta: <strong>{card.name}</strong>
            </p>
          )}
          <fieldset className="report-reasons">
            <legend>O que aconteceu?</legend>
            {REASONS.map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="report-reason"
                  value={value}
                  required
                  checked={reason === value}
                  onChange={() => setReason(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="form-field">
            <label htmlFor={noteId}>
              {reason === "other" ? "Conte o que aconteceu" : "Conte o que aconteceu (opcional)"}
            </label>
            <textarea
              id={noteId}
              rows={4}
              maxLength={NOTE_LIMIT}
              required={reason === "other"}
              value={note}
              aria-invalid={noteErrors.length > 0 || undefined}
              aria-describedby={[`${noteId}-conta`, noteErrors.length > 0 && `${noteId}-erros`]
                .filter(Boolean)
                .join(" ")}
              onChange={(event) => setNote(event.target.value)}
            />
            <p id={`${noteId}-conta`} className="hint report-counter">
              {note.length} de {NOTE_LIMIT} caracteres
            </p>
            {noteErrors.length > 0 && (
              <p id={`${noteId}-erros`} className="field-error">
                {noteErrors.map(sentence).join(" ")}
              </p>
            )}
          </div>
          <details className="report-context">
            <summary>O que vai junto</summary>
            <p className="hint">
              Para achar o problema mais rápido, o report leva também o que está abaixo. Nunca vai
              senha, token ou cookie.
            </p>
            <pre>{JSON.stringify(context, null, 2)}</pre>
          </details>
          {offline && (
            <p role="alert" className="form-error">
              Sem conexão. Guardamos o seu texto e mandamos de novo quando a internet voltar.
            </p>
          )}
          {send.error instanceof ApiError && (
            <p role="alert" className="form-error">
              {[send.error.message, ...otherErrors.map(sentence)].join(" ")}
            </p>
          )}
          <button type="submit" className="cta" disabled={send.isPending}>
            {send.isPending ? "Enviando…" : offline ? "Tentar agora" : "Enviar"}
          </button>
        </form>
      )}
    </PlainDialog>
  );
}
