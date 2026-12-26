import { useDeferredValue, useEffect, useState } from "react";
import { MaintenanceNotice } from "../Maintenance.tsx";
import { useMaintenance } from "../useMaintenance.ts";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../account/api.ts";
import { catalogQuery, packsQuery } from "../catalog/api.ts";
import { LoadError } from "../LoadError.tsx";
import { chances } from "./chances.ts";
import { SignInFirst } from "../SignInFirst.tsx";
import { buyPacks, markPacksSeen, useRetryKey, useShop, type ShopPack } from "./api.ts";
import { Opening, type Opened } from "./Opening.tsx";
import { PackCover } from "./PackCover.tsx";
import { packTheme } from "./packTheme.ts";
import { SecretCode } from "./SecretCode.tsx";
import { PlainDialog } from "../PlainDialog.tsx";
import { ShopFilters } from "./ShopFilters.tsx";
import {
  MIN_CARD_SEARCH,
  NO_PACK_FILTERS,
  cardsByPack,
  packFilters,
  packQuery,
  shownPacks,
  type PackFilters,
} from "./filters.ts";
import { currentQuery, replaceQuery } from "../catalog/query.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { eraName } from "../eras/eras.ts";
import { formatNumber } from "../format.ts";
import { queryKeys } from "../queryKeys.ts";
import { BusyButton } from "../BusyButton.tsx";
import "./shop.css";

const FIRST_COVERS = 2;
const PATTERNS = 4;
const NO_MATCHES = new Map<number, string[]>();

function matchText(names: string[]) {
  const listed = names.slice(0, 2).join(", ");
  return names.length > 2 ? `Tem ${listed} e mais ${names.length - 2}` : `Tem ${listed}`;
}

export function ShopPage() {
  const session = useSession();
  const user = session.data?.user;
  const shopOff = useMaintenance("shop");
  const shop = useShop(Boolean(user));
  const packs = useQuery(packsQuery);
  const client = useQueryClient();
  const covers = new Map(packs.data?.map((pack) => [pack.id, pack.cover_image]));
  const positions = new Map(packs.data?.map((pack) => [pack.id, pack.position]));
  const [filters, setFilters] = useState(() => packFilters(currentQuery()));
  const deferred = useDeferredValue(filters);
  useEffect(() => replaceQuery(packQuery(deferred)), [deferred]);
  const searching = deferred.q.trim().length >= MIN_CARD_SEARCH;
  const catalog = useQuery({ ...catalogQuery, enabled: searching });
  const [language] = useCardLanguage();
  const byCard =
    searching && catalog.data && packs.data
      ? cardsByPack(deferred.q, catalog.data.cards, packs.data, language)
      : NO_MATCHES;
  const shown = shop.data ? shownPacks(shop.data.packs, deferred, shop.data.balance, byCard) : [];
  const changeFilters = (change: Partial<PackFilters>) =>
    setFilters((old) => ({ ...old, ...change }));
  const resetFilters = () => setFilters(NO_PACK_FILTERS);
  const total = shop.data?.packs.length ?? 0;
  const count = shown.length === total ? `${total} pacotes` : `${shown.length} de ${total} pacotes`;
  const shopReady = shop.isSuccess;
  useEffect(() => {
    if (!shopReady) return;
    const timer = setTimeout(() => void client.prefetchQuery(catalogQuery), 1500);
    return () => clearTimeout(timer);
  }, [client, shopReady]);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const purchaseKey = useRetryKey();
  const buy = useMutation({
    mutationFn: ({ pack, count }: { pack: ShopPack; count: 1 | 10 }) =>
      buyPacks(pack, count, purchaseKey.take(`${pack.id}:${count}`)),
    onError: (error) => purchaseKey.keepOnlyIfOffline(error),
    onSuccess: (data, { pack }) => {
      purchaseKey.done();
      setOpened((old) => ({
        pack,
        openings: data.openings,
        balance: data.balance,
        number: (old?.number ?? 0) + 1,
      }));
      for (const key of [queryKeys.shop, queryKeys.session, queryKeys.collection]) {
        client.invalidateQueries({ queryKey: key });
      }
    },
  });

  const buying = (pack: ShopPack, count: number) =>
    buy.variables?.pack.id === pack.id && buy.variables.count === count;
  const missing = (pack: ShopPack, count: number) =>
    shop.data ? pack.price * count - shop.data.balance : 0;

  const hasNew = shop.data?.packs.some((pack) => pack.new) ?? false;
  useEffect(() => {
    if (hasNew) markPacksSeen().catch(() => undefined);
  }, [hasNew]);

  if (shopOff) return <MaintenanceNotice title="Loja" message={shopOff} />;
  if (session.isSuccess && !user) {
    return <SignInFirst title="Loja" reason="para comprar pacotes" />;
  }

  return (
    <main className="page shop-page">
      <header className="shop-head">
        <div>
          <h1>Loja</h1>
          {shop.data && (
            <p className="shop-balance">
              Você tem <strong>{formatNumber(shop.data.balance)} DP</strong>. Nível{" "}
              {shop.data.level}.
            </p>
          )}
        </div>
        {(shop.data || shop.isError) && (
          <p className="shop-tools">
            <Link className="cta secondary" to="/loja/conversor">
              Conversor de cartas
            </Link>
            <button type="button" className="cta secondary" onClick={() => setCodeOpen(true)}>
              Código secreto
            </button>
          </p>
        )}
      </header>
      {shop.data && (
        <p className="hint">Nos pacotes, carta que você ainda não tem sai 3 vezes mais.</p>
      )}
      <PlainDialog
        id="secret-code-title"
        title="Código secreto"
        open={codeOpen}
        onClose={() => setCodeOpen(false)}
      >
        <SecretCode
          onUnlocked={() => {
            for (const key of [queryKeys.shop, queryKeys.session, queryKeys.collection]) {
              client.invalidateQueries({ queryKey: key });
            }
          }}
        />
      </PlainDialog>
      <LoadError what="a loja" query={shop} />
      {user && shop.isPending && <p role="status">Carregando a loja…</p>}
      {buy.error && !opened && (
        <p role="alert" className="form-error">
          {buy.error.message}
        </p>
      )}
      {shop.data && (
        <ShopFilters
          filters={filters}
          onChange={changeFilters}
          onReset={resetFilters}
          status={searching && catalog.isPending ? `${count}. Procurando nas cartas…` : count}
        />
      )}
      {shop.data && shown.length === 0 && (
        <p className="shop-empty">
          Nenhum pacote com esses filtros.{" "}
          <button type="button" className="link-button" onClick={resetFilters}>
            Limpar filtros
          </button>
        </p>
      )}
      <ul className="shelf">
        {shown.map((pack, index) => {
          const position = positions.get(pack.id) ?? pack.id;
          const classes = [
            "pack-tile",
            packTheme(position),
            `pack-pattern-${position % PATTERNS}`,
            !pack.available && "locked",
            pack.new && pack.available && "is-new",
          ];
          return (
            <li key={pack.id} className={classes.filter(Boolean).join(" ")}>
              <div className="pack-stage">
                {pack.new && <strong className="new-pack">Novo</strong>}
                {!pack.available && <span className="pack-locked">Trancado</span>}
                <PackCover
                  image={covers.get(pack.id)}
                  name={pack.name}
                  label={`${pack.cards_per_pack} cartas`}
                  locked={!pack.available}
                  priority={index < FIRST_COVERS}
                />
              </div>
              <div className="pack-info">
                {filters.era === "" && <p className="pack-era">{eraName(pack.era)}</p>}
                <h2>{pack.name}</h2>
                <p className="pack-price">
                  {formatNumber(pack.price)} DP · {pack.cards_per_pack} cartas
                </p>
                {byCard.has(pack.id) && (
                  <p className="pack-match">{matchText(byCard.get(pack.id) ?? [])}</p>
                )}
                {pack.card_count > 0 && <PackProgress pack={pack} />}
                {pack.ultra_left ? (
                  <p className="pack-pity">
                    {pack.ultra_left === 1
                      ? "Ultra rara garantida no próximo pacote"
                      : `Ultra rara garantida em até ${pack.ultra_left} pacotes`}
                  </p>
                ) : null}
                {Object.keys(pack.chances).length > 0 && <PackChances weights={pack.chances} />}
                {pack.available ? (
                  <>
                    <p className="pack-buy">
                      {([1, 10] as const).map((count) => (
                        <BusyButton
                          key={count}
                          type="button"
                          className={count === 1 ? "cta" : "secondary"}
                          busy={buy.isPending && buying(pack, count)}
                          disabled={buy.isPending || missing(pack, count) > 0}
                          aria-describedby={
                            missing(pack, count) > 0 ? `pack-${pack.id}-dp` : undefined
                          }
                          onClick={() => buy.mutate({ pack, count })}
                        >
                          {count === 1
                            ? "Comprar 1"
                            : `Comprar 10 (${formatNumber(pack.price * 10)} DP)`}
                        </BusyButton>
                      ))}
                    </p>
                    {missing(pack, 10) > 0 && (
                      <p id={`pack-${pack.id}-dp`} className="pack-hint pack-short">
                        {missing(pack, 1) > 0
                          ? `Faltam ${formatNumber(missing(pack, 1))} DP para comprar 1.`
                          : `Faltam ${formatNumber(missing(pack, 10))} DP para comprar 10.`}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="pack-hint">{pack.hint}</p>
                    {pack.progress !== null && (
                      <p className="unlock-progress">
                        <span aria-hidden="true">Caminho para liberar · {pack.progress}%</span>
                        <progress
                          max={100}
                          value={pack.progress}
                          aria-label={`Caminho para liberar ${pack.name}`}
                        />
                      </p>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {opened && (
        <Opening
          opened={opened}
          buying={buy.isPending}
          error={opened && buy.error ? buy.error.message : undefined}
          onBuyAgain={() => buy.mutate({ pack: opened.pack, count: 1 })}
          onClose={() => {
            setOpened(null);
            buy.reset();
          }}
        />
      )}
    </main>
  );
}

function PackProgress({ pack }: { pack: ShopPack }) {
  const owned = pack.card_count - pack.missing;
  const percent = Math.round((owned * 100) / pack.card_count);
  return (
    <p className="pack-missing">
      <Link to={`/colecao?pacote=${pack.id}&ver=todas`}>
        {pack.missing === 0
          ? `Você tem todas as ${pack.card_count} cartas`
          : `Faltam ${pack.missing} de ${pack.card_count} cartas`}
      </Link>
      <span aria-hidden="true"> · {percent}%</span>
      <progress max={100} value={percent} aria-label={`Coleção de ${pack.name}`} />
    </p>
  );
}

function PackChances({ weights }: { weights: Record<string, number> }) {
  const odds = chances(weights);
  return (
    <details className="pack-chances">
      <summary>Ver as chances</summary>
      <div className="pack-chances-box">
        <table>
          <caption>Chances em cada carta</caption>
          <tbody>
            {odds.cardRows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{row.percent}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {odds.last.length > 0 && (
          <p>Última carta do pacote, sempre Rara ou melhor: {odds.last.join(" · ")}.</p>
        )}
      </div>
    </details>
  );
}
