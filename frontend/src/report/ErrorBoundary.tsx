import { Component, type ReactNode } from "react";
import { noteConsoleError, type CrashInfo } from "./journal.ts";
import { ReportRoot } from "./ReportDialog.tsx";
import { openReport } from "./store.ts";

type Props = { children: ReactNode; standalone?: boolean };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    noteConsoleError(`${error.name}: ${error.message}`);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const crash = {
      message: `${this.state.error.name}: ${this.state.error.message}`,
      stack: this.state.error.stack,
    };
    return <CrashScreen crash={crash} standalone={this.props.standalone} />;
  }
}

function CrashScreen(props: { crash: CrashInfo; standalone?: boolean }) {
  return (
    <main className="page crash-page">
      <h1>Algo deu errado</h1>
      <p>
        Esta tela parou por um erro nosso. Recarregue para continuar. Se acontecer de novo, mande o
        report: ele já leva o erro.
      </p>
      <p className="actions">
        <button type="button" className="cta" onClick={() => location.reload()}>
          Recarregar
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => openReport({ crash: props.crash })}
        >
          Reportar o erro
        </button>
      </p>
      {props.standalone && <ReportRoot />}
    </main>
  );
}
