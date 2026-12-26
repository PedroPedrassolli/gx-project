import { useDeferredValue, useEffect, useState } from "react";
import { Link } from "react-router";
import { useSession } from "../account/api.ts";
import { useCatalog } from "../catalog/api.ts";
import { currentQuery, replaceQuery } from "../catalog/query.ts";
import { EraTabs } from "../eras/EraTabs.tsx";
import { formatNumber } from "../format.ts";
import { LoadError } from "../LoadError.tsx";
import { PackCover } from "../shop/PackCover.tsx";
import { PackSearch } from "../shop/PackSearch.tsx";
import { packTheme } from "../shop/packTheme.ts";
import { SignInFirst } from "../SignInFirst.tsx";
import { useCollection } from "./api.ts";
import { CollectionHead } from "./CollectionHead.tsx";
import { CollectionLoading } from "./CollectionLoading.tsx";
import {
  SHELF_SORTS,
  countText,
  isComplete,
  missingText,
  shelf,
  shelfFilters,
  shelfQuery,
  type ShelfFilters,
  type ShelfPack,
} from "./packs.ts";
import { percentText } from "./progressText.ts";
import "./collection.css";

const FIRST_COVERS = 6;
const NO_FILTERS = shelfFilters(new URLSearchParams());

export function PacksPage() {
  const session = useSession();
  const user = session.data?.user;
  const catalog = useCatalog({ prefetchDetails: false });
  const collection = useCollection(Boolean(user));
  const [filters, setFilters] = useState(() => shelfFilters(currentQuery()));
  const deferred = useDeferredValue(filters);
  useEffect(() => replaceQuery(shelfQuery(deferred)), [deferred]);

  if (session.isSuccess && !user) {
    return <SignInFirst title="Coleção por pacote" reason="para ver a sua coleção" />;
  }

  if (user && collection.isPending) return <CollectionLoading />;

  const meta = collection.data?.meta;
  const shown = catalog.data && meta ? shelf(catalog.data.packs, meta.packs, deferred) : undefined;
  const change = (part: Partial<ShelfFilters>) => setFilters((old) => ({ ...old, ...part }));
  const notes = Object.fromEntries([
    ["", percentText(meta?.total.percent ?? 0)],
    ...(meta?.eras ?? []).map((era) => [era.id, percentText(era.percent)]),
  ]);

  return (
    <main className="page catalog-page">
      <CollectionHead view="packs" total={meta?.total} />
      <LoadError what="a coleção" query={collection} />
      <LoadError what="os pacotes" query={catalog} />
      <form
        className="filters"
        role="search"
        aria-label="Filtrar pacotes"
        onSubmit={(event) => event.preventDefault()}
      >
        <EraTabs all value={filters.era} notes={notes} onChange={(era) => change({ era })} />
        <PackSearch
          label="Buscar pacote"
          placeholder="Buscar pacote"
          q={filters.q}
          sort={filters.sort}
          sorts={SHELF_SORTS}
          onChange={change}
        />
        {!collection.isError && !catalog.isError && (
          <p className="hint" role="status">
            {shown ? countText(shown) : "Carregando os pacotes…"}
          </p>
        )}
      </form>
      {shown?.length === 0 && (
        <p>
          Nenhum pacote com esses filtros.{" "}
          <button type="button" className="link-button" onClick={() => setFilters(NO_FILTERS)}>
            Limpar filtros
          </button>
        </p>
      )}
      <ul className="pack-shelf">
        {shown?.map((pack, index) => (
          <li key={pack.id}>
            <PackLink pack={pack} priority={index < FIRST_COVERS} />
          </li>
        ))}
      </ul>
    </main>
  );
}

function PackLink({ pack, priority }: { pack: ShelfPack; priority: boolean }) {
  const classes = [
    "shelf-pack",
    packTheme(pack.position),
    pack.owned === 0 && "missing",
    isComplete(pack) && "complete",
  ];
  const anchor = `pacote-${pack.id}`;
  return (
    <Link
      id={anchor}
      className={classes.filter(Boolean).join(" ")}
      to={`/colecao?pacote=${pack.id}&ver=todas`}
      onClick={() => history.replaceState(history.state, "", `#${anchor}`)}
    >
      <PackCover
        image={pack.cover_image}
        label={`${Math.floor((pack.owned * 100) / pack.cards)}%`}
        priority={priority}
      />
      <span className="shelf-name">{pack.name}</span>{" "}
      <span className="shelf-count">
        {missingText(pack)}
        <span className="visually-hidden">
          , {formatNumber(pack.owned)} de {formatNumber(pack.cards)} cartas
        </span>
      </span>
      <progress value={pack.owned} max={pack.cards} aria-hidden="true" />
    </Link>
  );
}
