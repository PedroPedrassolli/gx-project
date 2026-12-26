import type { DeckSummary } from "../decks/api.ts";
import { deckSizeProblem } from "../decks/deck.ts";
import { deckArt, useDeckChoice } from "../decks/deckChoice.ts";
import { DeckPicker } from "../decks/DeckPicker.tsx";
import { deckEra, eraLimitProblem, eraLimitText, eraName } from "../eras/eras.ts";
import { PickerDialog } from "../PickerDialog.tsx";
import { roomDeckStatus, type RoomRules } from "./deckRules.ts";

export function RoomDeckDialog(props: {
  decks: DeckSummary[];
  start: string;
  rules: RoomRules;
  onUse: (id: string) => void;
  onClose: () => void;
}) {
  const { rules } = props;
  const choice = useDeckChoice(props.decks, props.start);
  const { deck } = choice;
  const problem =
    deck && (eraLimitProblem(deckEra(deck), rules.max_era) ?? deckSizeProblem(deck.counts));
  return (
    <PickerDialog
      id="room-deck-title"
      kicker="Duelar com"
      name={deck?.name ?? "um dos seus decks"}
      art={deckArt(deck)}
      onClose={props.onClose}
      note={
        problem && (
          <p id="room-deck-reason" className="hint">
            {problem}
          </p>
        )
      }
      action={
        deck && (
          <button
            type="button"
            className="cta"
            disabled={Boolean(problem)}
            aria-describedby={problem ? "room-deck-reason" : undefined}
            onClick={(event) => {
              props.onUse(String(deck.id));
              event.currentTarget.closest("dialog")?.close();
            }}
          >
            Usar este deck
          </button>
        )
      }
    >
      <p className="hint">
        {rules.max_era && `${eraLimitText(rules.max_era)}. `}
        {rules.banlist ? "Vale a banlist do jogo." : "Sem banlist."}
      </p>
      <DeckPicker
        decks={props.decks}
        choice={choice}
        statusOf={(each) => roomDeckStatus(each, rules)}
        factsOf={(each) => <span>{eraName(deckEra(each))}</span>}
      />
    </PickerDialog>
  );
}
