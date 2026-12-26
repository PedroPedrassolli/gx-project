import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import { ApiError } from "../api.ts";
import { ArtHead } from "../ArtHead.tsx";
import { BusyButton } from "../BusyButton.tsx";
import { useDecks } from "../decks/api.ts";
import { deckSizeProblem, deckStatus } from "../decks/deck.ts";
import { deckArt, suggestedDeck } from "../decks/deckChoice.ts";
import { deckEra, eraLimitProblem, eraName, fitsEraLimit } from "../eras/eras.ts";
import { LoadError } from "../LoadError.tsx";
import { OptionStatus } from "../OptionStatus.tsx";
import { roomAction, type Room, type RoomPlayer } from "./api.ts";
import { roomDeckStatus } from "./deckRules.ts";
import { RoomDeckDialog } from "./RoomDeckDialog.tsx";

export function RoomDeck(props: {
  room: Room;
  me: RoomPlayer;
  leaving: boolean;
  onLeave: () => void;
  onUpdate: (room: Room | undefined) => unknown;
}) {
  const { room, me } = props;
  const query = useDecks(true);
  const decks = query.data ?? [];
  const [deckId, setDeckId] = useState("");
  const [choosing, setChoosing] = useState(false);
  const ready = useMutation({
    mutationFn: (body: { deck_id?: string; ready: boolean }) =>
      roomAction(room.code, "ready", body),
    onSuccess: props.onUpdate,
  });

  const wanted = deckId || String(me.deck_id ?? "");
  const deck =
    decks.find((each) => String(each.id) === wanted) ?? suggestedDeck(decks, room.max_era);
  const chosen = String(deck?.id ?? wanted);
  const problem =
    deck &&
    !me.ready &&
    (eraLimitProblem(deckEra(deck), room.max_era) ?? deckSizeProblem(deck.counts));
  const noneFits = deck && !decks.some((each) => fitsEraLimit(deckEra(each), room.max_era));
  const reason = me.ready ? "Para trocar o deck, toque antes em “Não estou pronto”." : problem;
  const refused = ready.error instanceof ApiError ? (ready.error.fields.deck ?? []) : [];

  return (
    <>
      <section aria-labelledby="my-deck-title" className="my-deck">
        <ArtHead
          id="my-deck-title"
          kicker="Seu deck"
          name={deck?.name ?? (query.data ? "Nenhum deck" : "Sem a lista de decks")}
          art={deckArt(deck)}
        />
        <LoadError what="os seus decks" query={query} />
        {query.data && !deck && (
          <p>
            Você ainda não tem deck. <Link to="/decks">Monte um deck</Link> para duelar.
          </p>
        )}
        {deck && (
          <p className="my-deck-facts">
            <OptionStatus {...roomDeckStatus(deck, room)} />
            <span>{deckStatus(deck).sizes}</span>
            <span>{eraName(deckEra(deck))}</span>
          </p>
        )}
        {noneFits && (
          <p className="hint">
            Nenhum dos seus decks vale aqui. <Link to="/decks">Montar outro deck</Link>
          </p>
        )}
        <p className="actions">
          <BusyButton
            type="button"
            className="cta"
            busy={ready.isPending}
            disabled={!me.ready && (!deck || Boolean(problem))}
            aria-describedby={problem ? "deck-reason" : undefined}
            onClick={() => ready.mutate({ deck_id: chosen, ready: !me.ready })}
          >
            {me.ready ? "Não estou pronto" : "Estou pronto"}
          </BusyButton>
          {deck && (
            <button
              type="button"
              disabled={me.ready}
              aria-describedby={me.ready ? "deck-reason" : undefined}
              onClick={() => setChoosing(true)}
            >
              Trocar deck
            </button>
          )}
          <BusyButton type="button" busy={props.leaving} onClick={props.onLeave}>
            Sair da sala
          </BusyButton>
        </p>
        {reason && (
          <p id="deck-reason" className="hint">
            {reason}
          </p>
        )}
        {ready.error && (
          <div role="alert" className="form-error">
            <p>{ready.error.message}</p>
            {refused.length > 0 && (
              <ul>
                {refused.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
      {choosing && (
        <RoomDeckDialog
          decks={decks}
          start={chosen}
          rules={room}
          onUse={setDeckId}
          onClose={() => setChoosing(false)}
        />
      )}
    </>
  );
}
