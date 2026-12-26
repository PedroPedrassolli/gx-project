import { useMutation, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { isConflict } from "../api.ts";
import { useSession } from "../account/api.ts";
import { type DeckSummary } from "../decks/api.ts";
import { deckSizeProblem } from "../decks/deck.ts";
import { useDeckChoice } from "../decks/deckChoice.ts";
import { DeckPicker } from "../decks/DeckPicker.tsx";
import { startDuel, type Character } from "./api.ts";
import { PERSONAL } from "../browserData.ts";
import { readPreference, savePreference } from "../preferences.ts";
import { queryKeys } from "../queryKeys.ts";
import { BusyButton } from "../BusyButton.tsx";
import { LoadError } from "../LoadError.tsx";
import { PickerDialog } from "../PickerDialog.tsx";
import { DeckPrize } from "./DeckPrize.tsx";

export function DeckDialog(props: {
  character: Character;
  query: UseQueryResult<DeckSummary[]>;
  replace: boolean;
  onClose: () => void;
}) {
  const { character } = props;
  const navigate = useNavigate();
  const client = useQueryClient();
  const decks = props.query.data ?? [];
  const choice = useDeckChoice(decks, readPreference(PERSONAL.charactersDeck) ?? "");
  const { deck } = choice;
  const duel = useSession().data?.duel;
  const problem = deck && deckSizeProblem(deck.counts);
  const start = useMutation({
    mutationFn: (deckId: string) => startDuel(character.id, deckId, props.replace),
    onSuccess: (matchId, deckId) => {
      savePreference(PERSONAL.charactersDeck, deckId);
      client.invalidateQueries({ queryKey: queryKeys.characters });
      client.invalidateQueries({ queryKey: queryKeys.session });
      navigate(`/duelo/${matchId}`);
    },
    onError: (error) => {
      if (isConflict(error)) void client.invalidateQueries({ queryKey: queryKeys.session });
    },
  });

  return (
    <PickerDialog
      id="deck-dialog-title"
      kicker="Duelar contra"
      name={character.name}
      art={character.signature}
      onClose={props.onClose}
      note={
        <>
          {duel ? (
            <p id="deck-reason" className="hint">
              Termine o duelo em andamento antes de começar outro.{" "}
              <Link to={`/duelo/${duel.match_id}`}>Voltar para a mesa</Link>
            </p>
          ) : (
            problem && (
              <p id="deck-reason" className="hint">
                {problem} <Link to={`/decks/${deck.id}`}>Abrir no Deck Edit</Link>
              </p>
            )
          )}
          {start.error && (
            <p role="alert" className="form-error">
              {start.error.message}
            </p>
          )}
        </>
      }
      action={
        deck && (
          <BusyButton
            type="button"
            className="cta"
            busy={start.isPending}
            disabled={Boolean(duel || problem)}
            aria-describedby={duel || problem ? "deck-reason" : undefined}
            onClick={() => start.mutate(String(deck.id))}
          >
            {start.isPending ? "Começando…" : "Começar o duelo"}
          </BusyButton>
        )
      }
    >
      <p className="hint">
        {character.name} joga com “{character.deck}”. Sem relógio e sem banlist, dos dois lados.
        {decks.length > 0 && " Escolha o seu:"}
      </p>
      <LoadError what="os seus decks" query={props.query} />
      {decks.length === 0 ? (
        props.query.data && (
          <p>
            Você ainda não tem deck. <Link to="/decks">Monte um deck</Link> para duelar.
          </p>
        )
      ) : (
        <DeckPicker
          decks={decks}
          choice={choice}
          factsOf={(each) => <DeckPrize deck={each} character={character} />}
        />
      )}
    </PickerDialog>
  );
}
