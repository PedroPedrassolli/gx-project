import { openReport, type ReportRequest } from "./store.ts";

export function FloatingReportButton() {
  return (
    <button
      type="button"
      className="report-button"
      aria-label="Reportar problema"
      title="Reportar problema"
      onClick={() => openReport()}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 4.5h16v11H10.5L5.5 20v-4.5H4z" />
        <path d="M12 7.5v4.5M12 14v.01" />
      </svg>
    </button>
  );
}

export function ReportLink(props: { label: string; report?: ReportRequest }) {
  return (
    <button type="button" className="report-link" onClick={() => openReport(props.report)}>
      {props.label}
    </button>
  );
}
