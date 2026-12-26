import { startTransition, useDeferredValue, useMemo, useState } from "react";
import {
  EMPTY_FILTERS,
  filtersChanged,
  visibleCards,
  type Filters,
  type Language,
} from "../catalog/cards.ts";
import { type CardSummary, type Pack, usePackRarities } from "../catalog/api.ts";
import { useCollection, useMarkSeen } from "../collection/api.ts";
import { CatalogFilters } from "../catalog/Filters.tsx";
import { count } from "../format.ts";
import { CardTile } from "../catalog/CardTile.tsx";
import { copies, type DeckRow, type Section } from "./deck.ts";
import { allowDrop, dragCard, droppedRow } from "./drag.ts";

const PAGE = 60;

type Props = {
  cards: CardSummary[];
  packs: Pack[];
  eras: boolean;
  owned: Map<number, number>;
  rows: DeckRow[];
  language: Language;
  selected: number;
  onSelect: (id: number) => void;
  onRemove: (cardId: number, section: Section) => void;
};

export function Chest(props: Props) {
  const { owned, rows, language } = props;
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [pack, setPack] = useState("");
  const [onlyOwned, setOnlyOwned] = useState(true);
  const [onlyNew, setOnlyNew] = useState(false);
  const [recentFirst, setRecentFirst] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const rarities = usePackRarities(pack).data ?? null;
  const collection = useCollection(true).data?.data;
  const markSeen = useMarkSeen();
  const [newShown, setNewShown] = useState<Set<number>>(new Set());

  const deferred = useDeferredValue(filters);
  const fresh = useMemo(
    () => new Set(collection?.filter((row) => row.new).map((row) => row.card_id)),
    [collection],
  );
  const obtained = useMemo(
    () => new Map(collection?.map((row) => [row.card_id, row.obtained_at])),
    [collection],
  );
  const results = useMemo(() => {
    const sorted = visibleCards(props.cards, deferred, {
      pack,
      rarities,
      language,
      keep: (card) => (!onlyOwned || owned.has(card.id)) && (!onlyNew || newShown.has(card.id)),
    });
    if (!recentFirst) return sorted;
    return sorted.toSorted((a, b) =>
      (obtained.get(b.id) ?? "").localeCompare(obtained.get(a.id) ?? ""),
    );
  }, [
    props.cards,
    deferred,
    pack,
    rarities,
    language,
    onlyOwned,
    owned,
    onlyNew,
    newShown,
    recentFirst,
    obtained,
  ]);

  const reset = () => setShown(PAGE);

  return (
    <section
      aria-labelledby="chest-title"
      className="chest"
      onDragOver={(event) => allowDrop(event, "baú")}
      onDrop={(event) => {
        const row = droppedRow(event);
        if (row) props.onRemove(row.cardId, row.section);
      }}
    >
      <h2 id="chest-title" className="panel-title">
        Baú
      </h2>
      <p className="hint chest-hint">Toque numa carta para ver e pôr no deck, ou arraste.</p>
      <CatalogFilters
        title="Filtros do baú"
        eras={props.eras}
        filters={filters}
        onChange={(change) => {
          setFilters((old) => ({ ...old, ...change }));
          reset();
        }}
        pack={pack}
        onPack={(value) => {
          setPack(value);
          reset();
        }}
        packs={props.packs}
        results={results.length}
        onReset={() => {
          setFilters(EMPTY_FILTERS);
          setPack("");
          setOnlyOwned(true);
          setOnlyNew(false);
          setRecentFirst(false);
          reset();
        }}
        canReset={filtersChanged(filters, pack) || !onlyOwned || onlyNew || recentFirst}
      >
        <label className="choice only-owned">
          <input
            type="checkbox"
            checked={onlyOwned}
            onChange={(event) => {
              setOnlyOwned(event.target.checked);
              reset();
            }}
          />
          Só as que tenho
        </label>
        <label className="choice">
          <input
            type="checkbox"
            checked={recentFirst}
            onChange={(event) => {
              setRecentFirst(event.target.checked);
              reset();
            }}
          />
          Mais recentes primeiro
        </label>
      </CatalogFilters>

      {(fresh.size > 0 || onlyNew) && (
        <p className="chest-new">
          {fresh.size > 0
            ? `Você tem ${fresh.size} ${fresh.size === 1 ? "carta nova" : "cartas novas"}.`
            : "Você já viu todas as cartas novas."}
          <button
            type="button"
            aria-pressed={onlyNew}
            onClick={() => {
              setNewShown(new Set(fresh));
              setOnlyNew(!onlyNew);
              reset();
            }}
          >
            {onlyNew ? "Ver todas" : "Ver só as novas"}
          </button>
          {fresh.size > 0 && (
            <button
              type="button"
              onClick={() => {
                markSeen();
                setOnlyNew(false);
              }}
            >
              Marcar todas como vistas
            </button>
          )}
        </p>
      )}

      <p role="status">{count(results.length, "carta", "cartas")}</p>
      <ul className="card-grid chest-grid">
        {results.slice(0, shown).map((card) => {
          const have = owned.get(card.id) ?? 0;
          const inDeck = copies(rows, card.id);
          return (
            <li
              key={card.id}
              className="chest-item"
              draggable
              onDragStart={(event) => dragCard(event, card.id)}
            >
              <CardTile
                card={card}
                language={language}
                missing={have === 0}
                selected={props.selected === card.id}
                onSelect={() => {
                  props.onSelect(card.id);
                  if (fresh.has(card.id)) markSeen([card.id]);
                }}
              >
                {fresh.has(card.id) && <strong className="badge new-card">Nova</strong>}
                <span className="badge qty" aria-hidden="true">
                  {have}
                </span>
                {inDeck > 0 && (
                  <span className="badge in-deck" aria-hidden="true">
                    {inDeck} no deck
                  </span>
                )}
                <span className="visually-hidden">
                  {`(você tem ${have}${inDeck > 0 ? `, ${inDeck} no deck` : ""})`}
                </span>
              </CardTile>
            </li>
          );
        })}
      </ul>
      {results.length > shown && (
        <button
          type="button"
          onClick={() => startTransition(() => setShown((value) => value + PAGE))}
        >
          Mostrar mais
        </button>
      )}
    </section>
  );
}
