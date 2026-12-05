import { startTransition, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useSession } from "../account/session.ts";
import {
  EMPTY_FILTERS,
  FIRST_TILES,
  filtersChanged,
  matches,
  sortCards,
  type Filters,
} from "../catalog/cards.ts";
import { CardPanel, WIDE, useMediaQuery } from "../catalog/CardPanel.tsx";
import { NO_PACKS, useCatalog, usePackRarities } from "../catalog/data.ts";
import { CatalogFilters } from "../catalog/Filters.tsx";
import { currentQuery, filtersFromQuery, filtersQuery, replaceQuery } from "../catalog/query.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { CardTile } from "../catalog/parts.tsx";
import { useCollection, useMarkSeen, type Progress } from "./api.ts";
import { SignInFirst } from "../PageNotice.tsx";
import { usePageTitle } from "../pageTitle.ts";

const PAGE = 60;
const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

function progressText({ owned, cards, percent: value }: Progress) {
  return `${owned.toLocaleString("pt-BR")} de ${cards.toLocaleString("pt-BR")} (${percent.format(value)}%)`;
}

// Coleção do jogador (escopo 3.2 e 4; ADR 0015): o que ele tem, quantas cópias e quanto falta
// do pool e de cada pacote (essa porcentagem libera pacotes na loja). "Todas" mostra o pool
// inteiro, com as que ele ainda não tem apagadas. A carta nova (da loja ou de uma missão) fica
// marcada até o jogador abrir o detalhe dela, como no baú (GXP-42).
export function CollectionPage() {
  usePageTitle("Coleção");
  const session = useSession();
  const user = session.data?.user;
  const catalog = useCatalog();
  const collection = useCollection(Boolean(user));
  const [filters, setFilters] = useState<Filters>(() => filtersFromQuery(currentQuery()));
  // A loja abre a coleção já num pacote e em "Todas" (?pacote=10&ver=todas; GXP-152).
  const [pack, setPack] = useState(() => currentQuery().get("pacote") ?? "");
  const [language, setLanguage] = useCardLanguage();
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelected] = useState(() => Number(currentQuery().get("carta")) || 0);
  const [all, setAll] = useState(() => currentQuery().get("ver") === "todas");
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
  // A lista filtra com o valor "atrasado" dos filtros: o campo responde na hora a cada tecla e
  // a lista vem logo atrás, sem travar a digitação no celular.
  const deferred = useDeferredValue(filters);
  const results = useMemo(() => {
    if (!catalog.data || (pack !== "" && !rarities)) return [];
    const list = catalog.data.cards.filter(
      (card) =>
        (all || owned.has(card.id)) &&
        matches(card, deferred) &&
        (!rarities || rarities.has(card.id)),
    );
    return sortCards(list, deferred, language);
  }, [catalog.data, owned, all, deferred, pack, rarities, language]);
  const packNames = catalog.data?.packNames ?? NO_PACKS;
  useEffect(
    () => replaceQuery({ ...filtersQuery(deferred), pacote: pack, ver: all ? "todas" : "" }),
    [deferred, pack, all],
  );

  if (session.isSuccess && !user) {
    return <SignInFirst title="Coleção" reason="para ver a sua coleção" />;
  }

  if (user && collection.isPending) {
    return (
      <main className="page catalog-page">
        <header className="catalog-header">
          <h1>Coleção</h1>
        </header>
        <p role="status">Carregando a coleção…</p>
      </main>
    );
  }

  const meta = collection.data?.meta;
  return (
    <main className="page catalog-page">
      <header className="catalog-header">
        <h1>Coleção</h1>
      </header>

      {meta && (
        <section aria-labelledby="progress-title" className="progress">
          <h2 id="progress-title">Você tem {progressText(meta.total)} cartas do jogo</h2>
          <progress
            value={meta.total.owned}
            max={meta.total.cards}
            aria-labelledby="progress-title"
          />
          <details>
            <summary>Por pacote</summary>
            <ul className="pack-progress">
              {meta.packs.map((item) => (
                <li key={item.id}>
                  <span>{packNames.get(item.id)}</span> <span>{progressText(item)}</span>
                  {/* A barra repete o texto ao lado: o leitor de tela pula. */}
                  <progress value={item.owned} max={item.cards} aria-hidden="true" />
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}

      <div className="segmented" role="group" aria-label="Quais cartas mostrar">
        <button
          type="button"
          aria-pressed={!all}
          onClick={() => {
            setAll(false);
            setShown(PAGE);
          }}
        >
          Tenho
        </button>
        <button
          type="button"
          aria-pressed={all}
          onClick={() => {
            setAll(true);
            setShown(PAGE);
          }}
        >
          Todas
        </button>
      </div>

      <CatalogFilters
        title="Filtros da coleção"
        filters={filters}
        onChange={(change) => {
          setFilters((old) => ({ ...old, ...change }));
          setShown(PAGE);
        }}
        pack={pack}
        onPack={(value) => {
          setPack(value);
          setShown(PAGE);
        }}
        packs={catalog.data?.packs ?? []}
        results={collection.data && catalog.data ? results.length : undefined}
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
            onClose={() => {
              setSelected(0);
              replaceQuery({ carta: "" });
            }}
          />
        )}
        <section className="results" aria-label="Cartas da coleção">
          <p role="status">
            {collection.data && catalog.data
              ? `${results.length} ${results.length === 1 ? "carta" : "cartas"}`
              : "Carregando a coleção…"}
          </p>
          <ul className="card-grid">
            {results.slice(0, shown).map((card, index) => {
              const copies = owned.get(card.id) ?? 0;
              return (
                <li key={card.id}>
                  <CardTile
                    card={card}
                    language={language}
                    priority={index < FIRST_TILES}
                    selected={selected === card.id}
                    missing={copies === 0}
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
          {/* Em transição: o toque responde na hora e as próximas cartas vêm logo atrás. */}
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
