import { useEffect, useState } from "react";
import { MaintenanceNotice, useMaintenance } from "../Maintenance.tsx";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../account/session.ts";
import { catalogQuery, packsQuery } from "../catalog/data.ts";
import { LoadError, SignInFirst } from "../PageNotice.tsx";
import { buyPacks, markPacksSeen, useRetryKey, useShop, type ShopPack } from "./api.ts";
import { Opening, type Opened } from "./Opening.tsx";
import { PackCover } from "./PackCover.tsx";
import { SecretCode } from "./SecretCode.tsx";
import { formatNumber } from "../format.ts";
import { queryKeys } from "../queryKeys.ts";

const FIRST_COVERS = 2;

// A loja (escopo 3.4 e 4; GXP-86 e GXP-133): a prateleira na ordem do jogo, cada pacote com a
// capa, o preço em DP e, nos bloqueados, a dica e o quanto falta. Comprar abre os pacotes ali
// mesmo, carta por carta.
export function ShopPage() {
  const session = useSession();
  const user = session.data?.user;
  const shopOff = useMaintenance("shop");
  const shop = useShop(Boolean(user));
  const packs = useQuery(packsQuery);
  const client = useQueryClient();
  // A capa de cada pacote vem com a lista dos pacotes, sem o catálogo inteiro; o catálogo
  // (nome e imagem de cada carta da abertura) vem depois, com a loja já na tela.
  const covers = new Map(packs.data?.map((pack) => [pack.id, pack.cover_image]));
  const shopReady = shop.isSuccess;
  useEffect(() => {
    if (!shopReady) return;
    const timer = setTimeout(() => void client.prefetchQuery(catalogQuery), 1500);
    return () => clearTimeout(timer);
  }, [client, shopReady]);
  // A compra aberta: os pacotes, o saldo depois dela e um número que muda a cada compra
  // ("Abrir outro" recomeça a abertura do zero).
  const [opened, setOpened] = useState<Opened | null>(null);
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
      // O saldo mudou (topo e loja) e a coleção ganhou cartas.
      for (const key of [queryKeys.shop, queryKeys.session, queryKeys.collection]) {
        client.invalidateQueries({ queryKey: key });
      }
    },
  });

  // Quanto DP falta para comprar: com saldo curto, o botão desativa e a prateleira diz quanto
  // falta (GXP-117). Antes de o saldo chegar, nada falta.
  const missing = (pack: ShopPack, count: number) =>
    shop.data ? pack.price * count - shop.data.balance : 0;

  // Pacote novo na prateleira: o servidor guarda que o jogador já viu, e o destaque some na
  // próxima visita.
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
      <h1>Loja</h1>
      {shop.data && (
        <p className="shop-balance">
          Você tem <strong>{formatNumber(shop.data.balance)} DP</strong>. Nível {shop.data.level}.
        </p>
      )}
      {shop.isError && (
        <LoadError what="a loja" error={shop.error} onRetry={() => void shop.refetch()} />
      )}
      {user && shop.isPending && <p role="status">Carregando a loja…</p>}
      {buy.error && !opened && (
        <p role="alert" className="form-error">
          {buy.error.message}
        </p>
      )}
      <ul className="shelf">
        {shop.data?.packs.map((pack, index) => (
          <li key={pack.id} className={pack.available ? "pack-tile" : "pack-tile locked"}>
            <PackCover
              image={covers.get(pack.id)}
              locked={!pack.available}
              priority={index < FIRST_COVERS}
            />
            <h2>
              {pack.name}
              {pack.new && (
                <>
                  {" "}
                  <strong className="new-pack">Novo</strong>
                </>
              )}
            </h2>
            <p className="pack-price">
              {formatNumber(pack.price)} DP, {pack.cards_per_pack} cartas
            </p>
            {/* Quanto do pacote falta na coleção (GXP-152): o link abre a coleção em "Todas",
                só com as cartas dele, e as que faltam aparecem apagadas. */}
            {pack.card_count > 0 && (
              <p className="pack-missing">
                <Link to={`/colecao?pacote=${pack.id}&ver=todas`}>
                  {pack.missing === 0
                    ? `Você tem todas as ${pack.card_count} cartas`
                    : `Faltam ${pack.missing} de ${pack.card_count} cartas`}
                </Link>
              </p>
            )}
            {pack.available ? (
              <>
                <p className="pack-buy">
                  {([1, 10] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={count === 1 ? "cta" : undefined}
                      disabled={buy.isPending || missing(pack, count) > 0}
                      aria-describedby={missing(pack, count) > 0 ? `pack-${pack.id}-dp` : undefined}
                      onClick={() => buy.mutate({ pack, count })}
                    >
                      {count === 1 ? (
                        "Comprar 1"
                      ) : (
                        <>
                          {"Comprar 10 "}
                          <span className="buy-price">({formatNumber(pack.price * 10)} DP)</span>
                        </>
                      )}
                    </button>
                  ))}
                </p>
                {missing(pack, 10) > 0 && (
                  <p id={`pack-${pack.id}-dp`} className="pack-hint">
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
                    <progress
                      max={100}
                      value={pack.progress}
                      aria-label={`Caminho para liberar ${pack.name}`}
                    />
                    <span aria-hidden="true">{pack.progress}%</span>
                  </p>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {(shop.data || shop.isError) && (
        <>
          <section className="converter-link" aria-labelledby="converter-link-title">
            <h2 id="converter-link-title">Conversor de cartas</h2>
            <p>
              Troque de 10 a 99 cartas repetidas por 1 carta.{" "}
              <Link to="/loja/conversor">Abrir o conversor</Link>
            </p>
          </section>
          <SecretCode onUnlocked={() => client.invalidateQueries({ queryKey: queryKeys.shop })} />
        </>
      )}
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
