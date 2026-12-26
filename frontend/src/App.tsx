import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { User } from "./api.ts";
import { useSession } from "./account/api.ts";
import { BRAND, CARD_RANGE } from "./brand.ts";
import { CardImage } from "./catalog/CardImage.tsx";
import type { CardSummary } from "./catalog/api.ts";
import { useCharacters } from "./characters/api.ts";
import { ChallengerHero } from "./play/ChallengerHero.tsx";
import { useCollection } from "./collection/api.ts";
import { useShop, type Shop } from "./shop/api.ts";
import { EraNews } from "./eras/EraNews.tsx";
import { InstallApp } from "./install/InstallApp.tsx";
import { useChallenges } from "./challenges/api.ts";
import {
  forgetHomeSnapshot,
  readHomeSnapshot,
  saveHomeSnapshot,
  type HomeSnapshot,
} from "./homeSnapshot.ts";

type Duel = { match_id: number; room_code: string | null };
export function App() {
  const session = useSession();
  const user = session.data?.user;
  const loggedOut = session.isSuccess && !user;
  const [snapshot] = useState(readHomeSnapshot);
  useEffect(() => {
    if (loggedOut) forgetHomeSnapshot();
  }, [loggedOut]);

  if (user) {
    return (
      <PlayerHome
        nickname={user.nickname}
        user={user}
        duel={session.data?.duel ?? null}
        snapshot={snapshot?.user === user.id ? snapshot : null}
      />
    );
  }
  if (loggedOut) return <VisitorHome />;
  if (snapshot) return <PlayerHome nickname={snapshot.nickname} duel={null} snapshot={snapshot} />;
  return (
    <main className="page home">
      <h1>{BRAND}</h1>
    </main>
  );
}

const walletOf = (shop: Shop | undefined) =>
  shop && { balance: shop.balance, newPacks: shop.packs.filter((pack) => pack.new).length };

type PlayerHomeProps = {
  nickname: string;
  user?: User;
  duel: Duel | null;
  snapshot: HomeSnapshot | null;
};

function PlayerHome({ nickname, user, duel, snapshot }: PlayerHomeProps) {
  const characters = useCharacters(!duel);
  const collection = useCollection(true);
  const challenges = useChallenges(true);
  const shop = useShop(true);
  const live = characters.data?.characters;
  const rivals = live ?? snapshot?.characters;
  const played = rivals?.some((rival) => rival.wins > 0);
  const total = collection.data?.meta.total ?? snapshot?.collection;
  const progress = challenges.data ?? snapshot?.challenges;
  const wallet = walletOf(shop.data) ?? snapshot?.shop;
  const newPacks = wallet?.newPacks ?? 0;
  useEffect(() => {
    if (!user || !live) return;
    saveHomeSnapshot({
      user: user.id,
      nickname: user.nickname,
      characters: live,
      collection: total && { owned: total.owned, cards: total.cards },
      challenges: progress && { done: progress.done, total: progress.total },
      shop: walletOf(shop.data) ?? snapshot?.shop,
    });
  }, [user, live, total, progress, shop.data, snapshot]);

  if (!duel && characters.isPending && !snapshot) {
    return (
      <main className="page home">
        <h1>Olá, {nickname}</h1>
        <p role="status">Carregando…</p>
      </main>
    );
  }

  return (
    <main className="page home">
      <h1>Olá, {nickname}</h1>
      {played && <EraNews />}
      <div className="home-grid">
        {duel ? (
          <DuelHero matchId={duel.match_id} room={duel.room_code !== null} />
        ) : (
          <ChallengerHero characters={rivals} />
        )}

        <div className="home-side">
          <Link to="/colecao" className="home-stat">
            <StatArt image={89943723} />
            <span className="stat-text">
              <span className="tile-label">Coleção</span>
              <span className="tile-number">
                {total ? total.owned.toLocaleString("pt-BR") : "…"}{" "}
                <small>
                  {total ? `de ${total.cards.toLocaleString("pt-BR")} cartas` : "cartas"}
                </small>
              </span>
              <progress value={total?.owned ?? 0} max={total?.cards || 1} aria-hidden="true" />
            </span>
          </Link>
          <Link to="/desafios" className="home-stat">
            <StatArt image={35809262} />
            <span className="stat-text">
              <span className="tile-label">Desafios</span>
              <span className="tile-number">
                {progress ? progress.done : "…"}{" "}
                <small>{progress ? `de ${progress.total} concluídos` : "concluídos"}</small>
              </span>
              <progress value={progress?.done ?? 0} max={progress?.total || 1} aria-hidden="true" />
            </span>
          </Link>
          <Link to="/loja" className="home-stat">
            <span className="stat-icon">
              <ShopIcon />
            </span>
            <span className="stat-text">
              <strong>
                {newPacks > 0
                  ? `${newPacks} ${newPacks === 1 ? "pacote novo" : "pacotes novos"} na loja`
                  : "Loja de pacotes"}
              </strong>
              <span className="tile-label">
                {wallet
                  ? `Você tem ${wallet.balance.toLocaleString("pt-BR")} DP para gastar.`
                  : "Gaste o DP dos duelos em pacotes."}
              </span>
            </span>
          </Link>
        </div>
      </div>

      <nav className="home-shortcuts" aria-label="Seções do jogo">
        {SHORTCUTS.map((shortcut) => (
          <Link
            key={shortcut.to}
            to={shortcut.to}
            className={`home-shortcut frame-${shortcut.frame}`}
          >
            <span className="shortcut-art" aria-hidden="true">
              <CardImage
                card={shortcut.card}
                size="m"
                width={268}
                height={391}
                sizes="(width >= 48rem) 24rem, 66vw"
                lazy
              />
            </span>
            <span className="home-shortcut-text">
              <strong>{shortcut.title}</strong>
              <span>{shortcut.text}</span>
            </span>
          </Link>
        ))}
      </nav>

      <InstallApp />
    </main>
  );
}

function StatArt({ image }: { image: number }) {
  return (
    <span className="card-art" aria-hidden="true">
      <CardImage card={{ image }} size="m" width={268} height={391} lazy />
    </span>
  );
}

function DuelHero({ matchId, room }: { matchId: number; room: boolean }) {
  return (
    <section className="home-hero duel" aria-labelledby="hero-title">
      <div>
        <h2 id="hero-title">Você tem um duelo em andamento</h2>
        <p className="muted">
          {room
            ? "Se a sala tem limite de tempo, ele continua correndo enquanto você está fora."
            : "O computador espera: esse duelo não tem limite de tempo."}
        </p>
        <p className="actions">
          <Link className="cta" to={`/duelo/${matchId}`}>
            Voltar para a mesa
          </Link>
        </p>
      </div>
    </section>
  );
}

const SHORTCUTS = [
  {
    to: "/jogar",
    title: "Jogar",
    text: "Personagens e salas",
    frame: "effect",
    card: { image: 57116033 },
  },
  {
    to: "/decks",
    title: "Decks",
    text: "Monte e ajuste",
    frame: "spell",
    card: { image: 24094653 },
  },
  {
    to: "/colecao",
    title: "Coleção",
    text: "Suas cartas",
    frame: "normal",
    card: { image: 46986414 },
  },
  {
    to: "/loja",
    title: "Loja",
    text: "Pacotes e conversor",
    frame: "fusion",
    card: { image: 1546123 },
  },
];

const SHOWCASE: CardSummary[] = [
  { id: 1, name: "Kuriboh Alado", image: 57116033 },
  { id: 2, name: "Homem-Alado das Chamas, o HERÓI do Elemento", image: 35809262 },
  { id: 3, name: "Neos, o HERÓI do Elemento", image: 89943723 },
  { id: 4, name: "Dragão Final Cibernético", image: 1546123 },
  { id: 5, name: "Mago Negro", image: 46986414 },
];

function VisitorHome() {
  return (
    <main className="page home">
      <section className="home-welcome" aria-labelledby="welcome-title">
        <h1 id="welcome-title">{BRAND}</h1>
        <p className="lead">
          Monte seu deck com as cartas {CARD_RANGE} e duele online com os amigos ou contra os
          personagens do anime.
        </p>
        <p className="actions">
          <Link className="cta" to="/cadastro">
            Criar conta
          </Link>
          <Link className="cta secondary" to="/entrar">
            Entrar
          </Link>
          <Link className="cta secondary" to="/cartas">
            Ver as cartas
          </Link>
        </p>
        <div className="showcase" aria-hidden="true">
          {SHOWCASE.map((card) => (
            <CardImage key={card.id} card={card} size="m" width={268} height={391} />
          ))}
        </div>
      </section>

      <ul className="home-features">
        <li>
          <h2>Contra os personagens</h2>
          <p>O computador joga com os decks do anime, do primeiro rival ao último chefe.</p>
        </li>
        <li>
          <h2>Com os amigos</h2>
          <p>Crie uma sala, mande o código e duele em tempo real.</p>
        </li>
        <li>
          <h2>Sua coleção</h2>
          <p>Ganhe DP nos duelos, abra pacotes e monte os seus decks.</p>
        </li>
      </ul>
    </main>
  );
}

function ShopIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 3h12l1 4H5z" />
      <path d="M5 7h14v14H5z" />
      <path d="M9.5 12h5" />
    </svg>
  );
}
