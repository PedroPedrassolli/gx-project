import { startTransition, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router";
import { useSession } from "../account/api.ts";
import {
  EMPTY_FILTERS,
  FIRST_TILES,
  filtersChanged,
  visibleCards,
  type Filters,
} from "../catalog/cards.ts";
import { CardPanel, WIDE } from "../catalog/CardPanel.tsx";
import { useMediaQuery } from "../catalog/useMediaQuery.ts";
import { NO_PACKS, useCatalog, usePackRarities } from "../catalog/api.ts";
import { CatalogFilters } from "../catalog/Filters.tsx";
import { currentQuery, filtersFromQuery, filtersQuery, replaceQuery } from "../catalog/query.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { CardTile } from "../catalog/CardTile.tsx";
import { OwnedCopies } from "../catalog/OwnedCopies.tsx";
import { useCollection, useMarkSeen } from "./api.ts";
import { LoadError } from "../LoadError.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { useEraName } from "../eras/useEras.ts";
import { CollectionHead } from "./CollectionHead.tsx";
import { CollectionLoading } from "./CollectionLoading.tsx";
import { OpenPack } from "./OpenPack.tsx";
import { count } from "../format.ts";
import { percentText } from "./progressText.ts";
import { SHOWN, shownFromQuery, type Shown } from "./shown.ts";
import "./collection.css";

const PAGE = 60;

export function CollectionPage() {
  const { key } = useLocation();
  return <Collection key={key} />;
}

function Collection() {
  const eraName = useEraName();
  const session = useSession();
  const user = session.data?.user;
  const catalog = useCatalog();
  const collection = useCollection(Boolean(user));
  const [filters, setFilters] = useState<Filters>(() => filtersFromQuery(currentQuery()));
  const [pack, setPack] = useState(() => currentQuery().get("pacote") ?? "");
  const [language, setLanguage] = useCardLanguage();
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState(() => Number(currentQuery().get("carta")) || 0);
  const [shown, setShown] = useState<Shown>(() => shownFromQuery(currentQuery()));
  const wide = useMediaQuery(WIDE);
  const rarities = usePackRarities(pack).data ?? null;
  const markSeen = useMarkSeen();

  const owned = useMemo(
    () => new Map(collection.data?.data.map((row) => [row.card_id, row.quantity])),
    [collection.data],
  );
  const fresh = useMemo(
    () => new Set(collection.data?.data.filter((row) => row.new).map((row) => row.card_id)),
    [collection.data],
  );
  const deferred = useDeferredValue(filters);
  const results = useMemo(
    () =>
      catalog.data
        ? visibleCards(catalog.data.cards, deferred, {
            pack,
            rarities,
            language,
            keep: (card) => SHOWN[shown].keep(owned.has(card.id)),
          })
        : [],
    [catalog.data, owned, shown, deferred, pack, rarities, language],
  );
  const packNames = catalog.data?.packNames ?? NO_PACKS;
  useEffect(
    () => replaceQuery({ ...filtersQuery(deferred), pacote: pack, ver: shown }),
    [deferred, pack, shown],
  );

  if (session.isSuccess && !user) {
    return <SignInFirst title="Coleção" reason="para ver a sua coleção" />;
  }

  if (user && (collection.isPending || (pack !== "" && catalog.isPending))) {
    return <CollectionLoading />;
  }

  const meta = collection.data?.meta;
  const packOpen = catalog.data?.packs.find((item) => String(item.id) === pack);
  const packProgress = meta?.packs.find((item) => String(item.id) === pack);
  return (
    <main className="page catalog-page">
      <CollectionHead view={pack ? "packs" : "cards"} total={pack ? undefined : meta?.total}>
        {meta?.eras && (
          <ul className="era-progress">
            {meta.eras.map((era) => (
              <li key={era.id}>
                <span>{eraName(era.id)}</span>
                <strong>{percentText(era.percent)}</strong>
                <progress value={era.owned} max={era.cards} aria-hidden="true" />
              </li>
            ))}
          </ul>
        )}
      </CollectionHead>
      {packOpen && packProgress && <OpenPack pack={packOpen} progress={packProgress} />}

      <div className="segmented" role="group" aria-label="Quais cartas mostrar">
        {Object.entries(SHOWN).map(([value, { label }]) => (
          <button
            key={value}
            type="button"
            aria-pressed={shown === value}
            onClick={() => {
              setShown(value as Shown);
              setLimit(PAGE);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <CatalogFilters
        title="Filtros da coleção"
        eras={catalog.data?.eras}
        filters={filters}
        onChange={(change) => {
          setFilters((old) => ({ ...old, ...change }));
          setLimit(PAGE);
        }}
        pack={pack}
        onPack={(value) => {
          setPack(value);
          setLimit(PAGE);
        }}
        packs={catalog.data?.packs ?? []}
        results={collection.data && catalog.data ? results.length : undefined}
        onReset={() => {
          setFilters(EMPTY_FILTERS);
          setPack("");
          setLimit(PAGE);
        }}
        canReset={filtersChanged(filters, pack)}
      />

      <div className="catalog-body">
        {selected > 0 && (
          <CardPanel
            cardId={selected}
            language={language}
            onLanguage={setLanguage}
            packs={packNames}
            wide={wide}
            onClose={() => {
              setSelected(0);
              replaceQuery({ carta: "" });
            }}
          >
            <OwnedCopies copies={collection.data ? (owned.get(selected) ?? 0) : undefined} />
          </CardPanel>
        )}
        <section className="results" aria-label="Cartas da coleção">
          <LoadError what="a coleção" query={collection} />
          <LoadError what="as cartas" query={catalog} />
          {!collection.isError && !catalog.isError && (
            <p role="status">
              {collection.data && catalog.data
                ? count(results.length, "carta", "cartas")
                : "Carregando a coleção…"}
            </p>
          )}
          <ul className="card-grid">
            {results.slice(0, limit).map((card, index) => {
              const copies = owned.get(card.id) ?? 0;
              return (
                <li key={card.id}>
                  <CardTile
                    card={card}
                    language={language}
                    priority={index < FIRST_TILES}
                    selected={selected === card.id}
                    missing={copies === 0 && shown !== "faltam"}
                    onSelect={() => {
                      setSelected(card.id);
                      replaceQuery({ carta: String(card.id) });
                      if (fresh.has(card.id)) markSeen([card.id]);
                    }}
                  >
                    {fresh.has(card.id) && <span className="badge new-card">Nova</span>}
                    {copies > 0 && (
                      <span className="badge">
                        {copies} {copies === 1 ? "cópia" : "cópias"}
                      </span>
                    )}
                  </CardTile>
                </li>
              );
            })}
          </ul>
          {results.length > limit && (
            <button
              type="button"
              onClick={() => startTransition(() => setLimit((value) => value + PAGE))}
            >
              Mostrar mais
            </button>
          )}
        </section>
      </div>
    </main>
  );
}
