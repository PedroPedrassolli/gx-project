import { startTransition, useDeferredValue, useEffect, useMemo, useState } from "react";
import { EMPTY_FILTERS, FIRST_TILES, filtersChanged, visibleCards, type Filters } from "./cards.ts";
import { CardPanel, WIDE } from "./CardPanel.tsx";
import { useMediaQuery } from "./useMediaQuery.ts";
import { NO_PACKS, useCatalog, usePackRarities } from "./api.ts";
import { CatalogFilters } from "./Filters.tsx";
import { RARITIES, label } from "./labels.ts";
import { useCardLanguage } from "./language.ts";
import { CardTile } from "./CardTile.tsx";
import { currentQuery, filtersFromQuery, filtersQuery, replaceQuery } from "./query.ts";
import { BusyButton } from "../BusyButton.tsx";
import { useSession } from "../account/api.ts";
import { useCollection } from "../collection/api.ts";
import { count } from "../format.ts";
import { OwnedCopies } from "./OwnedCopies.tsx";

const PAGE = 60;

export function Catalog() {
  const catalog = useCatalog();
  const [filters, setFilters] = useState<Filters>(() => filtersFromQuery(currentQuery()));
  const [pack, setPack] = useState(() => currentQuery().get("pacote") ?? "");
  const [language, setLanguage] = useCardLanguage();
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelected] = useState(() => Number(currentQuery().get("carta")) || 0);
  const rarities = usePackRarities(pack).data ?? null;
  const wide = useMediaQuery(WIDE);
  const user = useSession().data?.user;
  const collection = useCollection(Boolean(user));
  const owned = useMemo(
    () => new Map(collection.data?.data.map((row) => [row.card_id, row.quantity])),
    [collection.data],
  );

  const deferred = useDeferredValue(filters);
  const results = useMemo(
    () =>
      catalog.data ? visibleCards(catalog.data.cards, deferred, { pack, rarities, language }) : [],
    [catalog.data, deferred, pack, rarities, language],
  );
  const packNames = catalog.data?.packNames ?? NO_PACKS;

  useEffect(() => replaceQuery({ ...filtersQuery(deferred), pacote: pack }), [deferred, pack]);

  function update(change: Partial<Filters>) {
    setFilters((old) => ({ ...old, ...change }));
    setShown(PAGE);
  }

  function select(id: number) {
    setSelected(id);
    replaceQuery({ carta: id > 0 ? String(id) : "" });
  }

  if (catalog.isError && !catalog.data) {
    return (
      <main className="page catalog-page">
        <h1>Cartas</h1>
        <p role="alert">Não deu para carregar as cartas.</p>
        <BusyButton type="button" busy={catalog.isFetching} onClick={() => catalog.refetch()}>
          Tentar de novo
        </BusyButton>
      </main>
    );
  }

  return (
    <main className="page catalog-page">
      <header className="catalog-header">
        <h1>Cartas</h1>
        <p className="lead">Todas as cartas do jogo, com o texto em português.</p>
      </header>

      <CatalogFilters
        title="Filtros do catálogo"
        eras={catalog.data?.eras}
        filters={filters}
        onChange={update}
        pack={pack}
        onPack={(value) => {
          setPack(value);
          setShown(PAGE);
        }}
        packs={catalog.data?.packs ?? []}
        results={catalog.data ? results.length : undefined}
        onReset={() => {
          setFilters(EMPTY_FILTERS);
          setPack("");
          setShown(PAGE);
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
            onClose={() => select(0)}
          >
            {user && (
              <OwnedCopies copies={collection.data ? (owned.get(selected) ?? 0) : undefined} />
            )}
          </CardPanel>
        )}
        <section className="results" aria-label="Cartas">
          <p role="status">
            {catalog.data ? count(results.length, "carta", "cartas") : "Carregando as cartas…"}
          </p>
          {catalog.data && results.length === 0 && (
            <p className="muted">
              Nenhuma carta com esses filtros. Mude a busca ou use “Limpar filtros”.
            </p>
          )}
          <ul className="card-grid">
            {results.slice(0, shown).map((card, index) => (
              <li key={card.id}>
                <CardTile
                  card={card}
                  language={language}
                  priority={index < FIRST_TILES}
                  selected={selected === card.id}
                  onSelect={() => select(card.id)}
                >
                  {rarities && (
                    <span className="badge">{label(RARITIES, rarities.get(card.id))}</span>
                  )}
                </CardTile>
              </li>
            ))}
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
      </div>
    </main>
  );
}
