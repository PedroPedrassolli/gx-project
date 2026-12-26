import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { PERSONAL } from "../browserData.ts";
import { BusyButton } from "../BusyButton.tsx";
import { DeckFan } from "../decks/DeckFan.tsx";
import { eraName } from "../eras/eras.ts";
import { PlainDialog } from "../PlainDialog.tsx";
import { savePreference } from "../preferences.ts";
import { queryKeys } from "../queryKeys.ts";
import { receiveStarter, type Character, type Starter } from "./api.ts";
import "./starter-deck.css";

type Props = { starter: Starter; rival: Character | undefined; onDuel: () => void };

export function StarterDeck({ starter, rival, onDuel }: Props) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const receive = useMutation({
    mutationFn: () => receiveStarter(starter.era),
    onSuccess: (deckId) => {
      if (deckId) savePreference(PERSONAL.charactersDeck, String(deckId));
      setOpen(true);
      for (const key of ["characters", "decks", "collection", "recipes", "shop"] as const) {
        void client.invalidateQueries({ queryKey: queryKeys[key] });
      }
    },
  });
  return (
    <>
      {!starter.received && !receive.isSuccess && (
        <section className="starter-deck" aria-labelledby="starter-title">
          <DeckFan cover={starter.cover} />
          <div>
            <h2 id="starter-title" className="starter-title">
              <span className="starter-kicker">Deck inicial · {eraName(starter.era)}</span>{" "}
              {starter.name}
            </h2>
            <p>
              O deck do {starter.owner}, pronto para duelar. {starter.mechanic}
            </p>
          </div>
          <BusyButton
            type="button"
            className="cta"
            busy={receive.isPending}
            onClick={() => receive.mutate()}
          >
            {receive.isPending ? "Recebendo…" : "Receber o deck"}
          </BusyButton>
          {receive.error && (
            <p role="alert" className="form-error">
              {receive.error.message}
            </p>
          )}
        </section>
      )}
      <PlainDialog
        id="starter-received"
        title="Deck recebido"
        open={open}
        onClose={() => setOpen(false)}
      >
        <div className="starter-received">
          <DeckFan cover={starter.cover} />
          <p>
            As cartas do {starter.name} entraram na sua coleção, e o deck já está nos seus decks.
          </p>
          <h3>Como ele joga</h3>
          <ol>
            {starter.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="actions">
            {rival && (
              <button
                type="button"
                className="cta"
                onClick={() => {
                  setOpen(false);
                  onDuel();
                }}
              >
                Duelar contra {rival.name}
              </button>
            )}
            <Link className="cta secondary" to="/decks">
              Ver os meus decks
            </Link>
          </p>
        </div>
      </PlainDialog>
    </>
  );
}
