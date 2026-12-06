import { type MatchState } from "./api.ts";
import { isCommandPrompt, phaseCommands } from "./commands.ts";

// O que fazer agora, na faixa das fases: na sua vez de agir, ir de fase, encerrar o turno e
// a lista de todas as ações; com uma pergunta minimizada, "Responder"; no fim, "Ver o
// resultado"; senão, de quem é a vez. A linha tem sempre a mesma altura: a mesa não pula.
export function TurnActions(props: {
  state: MatchState;
  names: string[];
  pending: boolean;
  error?: string;
  title?: string;
  onAnswer: (response: Record<string, unknown>) => void;
  onAllCommands: () => void;
  onRespond: () => void;
  onResult: () => void;
  onSkip?: () => void;
}) {
  const { state } = props;
  const prompt = state.status === "dueling" ? state.view.prompt : undefined;
  let content;
  if (state.status === "finished") {
    content = (
      <button type="button" className="cta" onClick={props.onResult}>
        Ver o resultado
      </button>
    );
  } else if (prompt && isCommandPrompt(prompt)) {
    content = (
      <>
        {phaseCommands(prompt).map((item) => (
          <button
            key={item.command}
            type="button"
            className={item.command === "end" ? "secondary" : "cta"}
            disabled={props.pending}
            onClick={() => props.onAnswer({ command: item.command })}
          >
            {item.label}
          </button>
        ))}
        <button type="button" className="secondary" onClick={props.onAllCommands}>
          Todas as ações
        </button>
      </>
    );
  } else if (prompt && props.title) {
    content = (
      <button type="button" className="cta" onClick={props.onRespond}>
        Responder: {props.title}
      </button>
    );
  } else {
    const waiting = state.view.waiting_for ?? state.view.turn_team;
    content = (
      <>
        <span className="turn-waiting">Esperando {props.names[waiting]}…</span>
        {props.onSkip && (
          <button
            type="button"
            className="secondary"
            aria-label={`Pular a jogada de ${props.names[waiting]}`}
            onClick={props.onSkip}
          >
            Pular
          </button>
        )}
      </>
    );
  }
  return (
    <div className="turn-actions">
      {content}
      {props.error && (
        <p role="alert" className="form-error duel-error">
          {props.error}
        </p>
      )}
    </div>
  );
}
