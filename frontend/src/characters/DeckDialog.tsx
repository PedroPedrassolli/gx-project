import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { isConflict } from "../api.ts";
import { useSession } from "../account/session.ts";
import { type DeckSummary } from "../decks/api.ts";
import { deckSizeProblem } from "../decks/deck.ts";
import { startDuel, type Character } from "./api.ts";
import { PERSONAL } from "../browserData.ts";
import { queryKeys } from "../queryKeys.ts";

function savedDeck() {
  try {
    return localStorage.getItem(PERSONAL.charactersDeck) ?? "";
  } catch {
    return "";
  }
}

// O modal do deck: escolhe com qual deck duelar e começa. Lembra o último deck usado neste
// navegador.
export function DeckDialog(props: {
  character: Character;
  decks: DeckSummary[] | undefined;
  replace: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const client = useQueryClient();
  const [deckId, setDeckId] = useState(savedDeck);
  const decks = props.decks ?? [];
  const chosen = decks.some((deck) => String(deck.id) === deckId)
    ? deckId
    : String(decks[0]?.id ?? "");
  // Com outro duelo em andamento ou com um deck que já não vale pela contagem, o duelo não
  // começa; o modal diz o porquê e leva aonde resolver (GXP-117).
  const duel = useSession().data?.duel;
  const chosenDeck = decks.find((deck) => String(deck.id) === chosen);
  const problem = chosenDeck && deckSizeProblem(chosenDeck.counts);
  const start = useMutation({
    mutationFn: () => startDuel(props.character.id, chosen, props.replace),
    onSuccess: (matchId) => {
      try {
        localStorage.setItem(PERSONAL.charactersDeck, chosen);
      } catch {
        // Sem armazenamento (aba anônima, por exemplo): na próxima, o primeiro deck.
      }
      client.invalidateQueries({ queryKey: queryKeys.characters });
      client.invalidateQueries({ queryKey: queryKeys.session });
      navigate(`/duelo/${matchId}`);
    },
    onError: (error) => {
      if (isConflict(error)) void client.invalidateQueries({ queryKey: queryKeys.session });
    },
  });

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="duel-dialog deck-dialog"
      closedby="any"
      aria-labelledby="deck-dialog-title"
      onClose={props.onClose}
    >
      <h2 id="deck-dialog-title">Duelar contra {props.character.name}</h2>
      <p className="hint">
        Deck dele: {props.character.deck}. Sem relógio e sem banlist, dos dois lados.
      </p>
      {props.decks && decks.length === 0 ? (
        <p>
          Você ainda não tem deck. <Link to="/decks">Monte um deck</Link> para duelar.
        </p>
      ) : (
        <form
          id="deck-form"
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            start.mutate();
          }}
        >
          <div className="form-field">
            <label htmlFor="character-deck">Seu deck</label>
            <select
              id="character-deck"
              value={chosen}
              onChange={(event) => setDeckId(event.target.value)}
            >
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>
          </div>
          {duel ? (
            <p id="deck-reason" className="hint">
              Termine o duelo em andamento antes de começar outro.{" "}
              <Link to={`/duelo/${duel.match_id}`}>Voltar para a mesa</Link>
            </p>
          ) : (
            problem &&
            chosenDeck && (
              <p id="deck-reason" className="hint">
                {problem} <Link to={`/decks/${chosenDeck.id}`}>Abrir no Deck Edit</Link>
              </p>
            )
          )}
          {start.error && (
            <p role="alert" className="form-error">
              {start.error.message}
            </p>
          )}
        </form>
      )}
      <p className="actions">
        {decks.length > 0 && (
          <button
            type="submit"
            form="deck-form"
            className="cta"
            disabled={start.isPending || Boolean(duel || problem)}
            aria-describedby={duel || problem ? "deck-reason" : undefined}
          >
            {start.isPending ? "Começando…" : "Começar o duelo"}
          </button>
        )}
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
          Cancelar
        </button>
      </p>
    </dialog>
  );
}
