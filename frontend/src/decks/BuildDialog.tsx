import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ApiError } from "../api.ts";
import { useCollection } from "../collection/api.ts";
import { useCatalog, type CardSummary } from "../catalog/api.ts";
import { displayName } from "../catalog/cards.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { LoadError } from "../LoadError.tsx";
import { PlainDialog } from "../PlainDialog.tsx";
import { completeDeck, saveNewDeck, type CreatedDeck } from "./api.ts";
import { BuiltDeck } from "./BuiltDeck.tsx";
import { CardPicker } from "./CardPicker.tsx";
import { startingRows } from "./deck.ts";

type Props = { onCreated: (deck: CreatedDeck) => void; onClose: () => void };

export function BuildDialog({ onCreated, onClose }: Props) {
  const catalog = useCatalog();
  const collection = useCollection(true);
  const [language] = useCardLanguage();
  const [picked, setPicked] = useState<CardSummary>();
  const build = useMutation({ mutationFn: completeDeck });
  const create = useMutation({
    mutationFn: () => saveNewDeck(deckName, build.data?.cards ?? []),
    onSuccess: onCreated,
  });
  const cards = catalog.data?.byId;
  const owned = new Map(collection.data?.data.map((row) => [row.card_id, row.quantity]));
  const deckName = picked ? `Deck de ${displayName(picked, language)}`.slice(0, 40) : "";
  const failure = build.error ?? create.error;
  const pick = (card: CardSummary) => {
    setPicked(card);
    create.reset();
    build.mutate(startingRows(card, owned.get(card.id) ?? 0));
  };

  return (
    <PlainDialog id="build-title" title="Montar deck automático" open onClose={onClose}>
      <LoadError what="as cartas" query={catalog} />
      <LoadError what="a sua coleção" query={collection} />
      {!cards || !collection.data ? (
        !catalog.isError && !collection.isError && <p role="status">Carregando a sua coleção…</p>
      ) : (
        <>
          {!picked && <CardPicker cards={cards} owned={owned} language={language} onPick={pick} />}
          {picked && build.isPending && (
            <p role="status">Montando em volta de {displayName(picked, language)}…</p>
          )}
          {failure && (
            <p role="alert" className="form-error">
              {failure instanceof ApiError ? failure.message : "Sem conexão. Tente de novo."}
            </p>
          )}
          {picked && build.data && (
            <BuiltDeck
              name={displayName(picked, language)}
              built={build.data}
              cards={cards}
              language={language}
              saving={create.isPending}
              onSave={() => create.mutate()}
            />
          )}
          {picked && !build.isPending && (
            <p className="actions build-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setPicked(undefined);
                  build.reset();
                }}
              >
                Escolher outra carta
              </button>
            </p>
          )}
        </>
      )}
    </PlainDialog>
  );
}
