import type { ReactNode } from "react";
import { Link } from "react-router";
import { EraTabs } from "../eras/EraTabs.tsx";
import { eraName, type EraId } from "../eras/eras.ts";
import { OptionCard } from "../OptionCard.tsx";
import type { Status } from "../OptionStatus.tsx";
import type { DeckSummary } from "./api.ts";
import { deckStatus } from "./deck.ts";
import { decksByEra, type DeckChoice } from "./deckChoice.ts";

export function DeckPicker(props: {
  decks: DeckSummary[];
  choice: DeckChoice & { pick: (id: string) => void; setEra: (era: EraId) => void };
  statusOf?: (deck: DeckSummary) => Status;
  factsOf?: (deck: DeckSummary) => ReactNode;
}) {
  const { era, listed, deck: chosen, pick, setEra } = props.choice;
  const { statusOf = deckStatus, factsOf } = props;
  return (
    <>
      <EraTabs
        value={era}
        notes={decksByEra(props.decks)}
        onChange={(value) => value && setEra(value)}
      />
      {listed.length === 0 ? (
        <p>
          Você não tem deck da época {eraName(era)}. <Link to="/decks">Monte um deck</Link> com uma
          carta dela.
        </p>
      ) : (
        <fieldset className="deck-options">
          <legend className="visually-hidden">Seu deck</legend>
          {listed.map((deck) => (
            <OptionCard
              key={deck.id}
              group="deck"
              value={deck.id}
              checked={deck.id === chosen?.id}
              onChoose={() => pick(String(deck.id))}
              title={deck.name}
              status={statusOf(deck)}
            >
              <span>{deckStatus(deck).sizes}</span>
              {factsOf?.(deck)}
            </OptionCard>
          ))}
        </fieldset>
      )}
    </>
  );
}
