import { useEffect, useRef, useState, type RefObject } from "react";
import { CardImage, preloadCardImages } from "../catalog/CardImage.tsx";
import { IMAGE_WIDTHS, displayName, type CardSummary, type Language } from "../catalog/cards.ts";
import { useCatalog } from "../catalog/data.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { RARITIES, label } from "../catalog/labels.ts";
import { FeaturedCard } from "./Featured.tsx";
import { type DrawnCard, type ShopPack } from "./api.ts";
import { RANK, summarize } from "./summary.ts";
import { formatNumber } from "../format.ts";

export type Opened = { pack: ShopPack; openings: DrawnCard[][]; balance: number; number: number };

// A abertura em tela cheia (GXP-138), num <dialog>: o Esc e o "×" fecham e o foco fica dentro.
// O que muda a cada compra fica no Packs, que recomeça quando chega uma compra nova.
export function Opening(props: {
  opened: Opened;
  buying: boolean;
  error?: string;
  onBuyAgain: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    element?.querySelector<HTMLButtonElement>("button.card-back")?.focus();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="pack-dialog"
      aria-labelledby="opening-title"
      onClose={props.onClose}
    >
      <Packs key={props.opened.number} {...props} />
    </dialog>
  );
}

// A carta que vai para o meio: a mais rara do pacote; no empate, a última (a de raridade
// aumentada, que fecha o pacote).
function featuredIndex(cards: DrawnCard[]) {
  let best = 0;
  let bestRank = -1;
  cards.forEach((card, index) => {
    const rank = RANK.indexOf(card.rarity);
    if (rank >= bestRank) {
      best = index;
      bestRank = rank;
    }
  });
  return best;
}

// Os pacotes da compra, um por vez: todas as cartas começam viradas, a mais rara no meio e
// grande. Toque em cada uma para ver, ou "Virar todas"; depois, o mesmo lugar abre o próximo
// pacote ou, no último, "Abrir outro" compra mais um do mesmo pacote. Na compra de vários,
// "Ver tudo" pula as aberturas e mostra o resumo (GXP-151).
function Packs(props: { opened: Opened; buying: boolean; error?: string; onBuyAgain: () => void }) {
  const { pack, openings, balance } = props.opened;
  const catalog = useCatalog({ prefetchDetails: false });
  const [language] = useCardLanguage();
  const [packIndex, setPackIndex] = useState(0);
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const [summary, setSummary] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  // O botão da carta que virou some: depois de cada virada, o foco vai para a próxima carta
  // ainda virada ou, no fim, para o botão principal. Dá para abrir tudo no Enter.
  const moveFocus = useRef(true);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (list.current?.querySelector<HTMLButtonElement>("button.card-back") ?? action.current)?.focus();
  });
  const cards = openings[packIndex] ?? [];
  const byId = catalog.data?.byId;
  // As imagens do pacote aberto baixam já, antes de virar, e as do próximo, com prioridade
  // baixa: a carta aparece pronta, sem quadro vazio no meio da virada.
  useEffect(() => {
    if (!byId) return;
    const images = (drawn: DrawnCard[] | undefined) =>
      (drawn ?? []).map((item) => byId.get(item.id));
    preloadCardImages(images(openings[packIndex]), "m");
    preloadCardImages(images(openings[packIndex + 1]), "m", "low");
  }, [byId, packIndex, openings]);

  const flip = (indexes: number[]) => {
    moveFocus.current = true;
    setFlipped((old) => new Set([...old, ...indexes]));
  };
  // Abre um pacote da compra: o próximo, fechado; o que o resumo escolheu, já virado.
  const openPack = (index: number, open: boolean) => {
    moveFocus.current = true;
    setSummary(false);
    setPackIndex(index);
    setFlipped(new Set(open ? (openings[index] ?? []).map((_, card) => card) : []));
  };
  const showSummary = () => {
    moveFocus.current = true;
    setSummary(true);
  };
  const featured = featuredIndex(cards);
  const done = flipped.size >= cards.length;
  const last = packIndex === openings.length - 1;
  const missing = pack.price - balance;
  const total = openings.flat().length;
  const buyAgain = (
    <button
      ref={summary ? undefined : action}
      type="button"
      className="cta"
      disabled={props.buying || missing > 0}
      aria-describedby={missing > 0 ? "open-another-dp" : undefined}
      onClick={props.onBuyAgain}
    >
      {props.buying ? "Abrindo…" : `Abrir outro (${formatNumber(pack.price)} DP)`}
    </button>
  );
  return (
    <div className="pack-screen">
      <header className="pack-head">
        <div>
          <h2 id="opening-title">
            {summary
              ? `${pack.name}: ${openings.length} pacotes`
              : openings.length > 1
                ? `Pacote ${packIndex + 1} de ${openings.length}: ${pack.name}`
                : pack.name}
          </h2>
          <p className="muted">
            {summary ? `${total} cartas` : `Pacote de ${cards.length} cartas`}
          </p>
        </div>
        <form method="dialog">
          <button type="submit" className="close-button" aria-label="Fechar o pacote">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </form>
      </header>
      <p role="status" className={byId ? "visually-hidden" : "muted"}>
        {!byId
          ? "Carregando as cartas…"
          : summary
            ? `Todas as ${total} cartas da compra.`
            : `${flipped.size} de ${cards.length} cartas viradas.`}
      </p>

      {summary ? (
        <PurchaseSummary
          openings={openings}
          byId={byId}
          language={language}
          first={action}
          onPack={(index) => openPack(index, true)}
        />
      ) : (
        <ol ref={list} className="pack-cards" aria-label="Cartas do pacote">
          {cards.map((drawn, index) => {
            const card = byId?.get(drawn.id);
            const name = card ? displayName(card, language) : "Carta";
            const classes = ["drawn", index === featured && "featured", `rarity-${drawn.rarity}`];
            // Sem o catálogo ainda (a primeira visita, a rede lenta), a carta espera fechada:
            // virada antes, seria uma face sem nome (GXP-142).
            if (!flipped.has(index) || !byId) {
              return (
                <li key={`${packIndex}-${index}`} className={classes.filter(Boolean).join(" ")}>
                  <button
                    type="button"
                    className="card-back"
                    aria-label={`Virar a carta ${index + 1}`}
                    onClick={() => flip([index])}
                  />
                  <span className="drawn-tags">
                    {drawn.rare_slot ? "Rara ou melhor" : "Toque para virar"}
                  </span>
                </li>
              );
            }
            if (index === featured) {
              return (
                <li key={`${packIndex}-${index}`} className={classes.filter(Boolean).join(" ")}>
                  <FeaturedCard card={card} name={name} rarity={drawn.rarity} isNew={drawn.new} />
                </li>
              );
            }
            return (
              <li key={`${packIndex}-${index}`} className={classes.filter(Boolean).join(" ")}>
                <span className="face">
                  <CardImage card={card} size="m" width={IMAGE_WIDTHS.m} height={391} alt={name} />
                </span>
                <span className="drawn-tags">
                  <span className={`rarity rarity-${drawn.rarity}`}>
                    {label(RARITIES, drawn.rarity)}
                  </span>
                  {drawn.new && <strong className="new-card">Nova</strong>}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <div className="pack-actions">
        {summary ? (
          buyAgain
        ) : !done ? (
          <button ref={action} type="button" onClick={() => flip(cards.map((_, index) => index))}>
            Virar todas
          </button>
        ) : !last ? (
          <button
            ref={action}
            type="button"
            className="cta"
            onClick={() => openPack(packIndex + 1, false)}
          >
            Abrir o próximo pacote
          </button>
        ) : (
          buyAgain
        )}
        {openings.length > 1 && !summary && (
          <button type="button" className="secondary" onClick={showSummary}>
            Ver tudo
          </button>
        )}
        {props.error && (
          <p role="alert" className="form-error">
            {props.error}
          </p>
        )}
        <p className="muted">
          Saldo: {formatNumber(balance)} DP. As cartas já estão na sua coleção.
          {(summary || (done && last)) && missing > 0 && (
            <span id="open-another-dp"> Faltam {formatNumber(missing)} DP para abrir outro.</span>
          )}
        </p>
      </div>
    </div>
  );
}

// O resumo da compra (GXP-151): todas as cartas numa lista só e o caminho de volta para a
// abertura de cada pacote, já com as cartas viradas.
function PurchaseSummary(props: {
  openings: DrawnCard[][];
  byId: Map<number, CardSummary> | undefined;
  language: Language;
  first: RefObject<HTMLButtonElement | null>;
  onPack: (index: number) => void;
}) {
  return (
    <div className="purchase-summary">
      <ul aria-label="Cartas da compra">
        {summarize(props.openings).map((row) => {
          const card = props.byId?.get(row.id);
          return (
            <li key={`${row.id}-${row.rarity}`}>
              <span className="summary-art" aria-hidden="true">
                <CardImage card={card} size="p" width={56} height={82} />
              </span>
              <span className="summary-name">
                {card ? displayName(card, props.language) : "Carta"}
              </span>
              <span className="summary-tags">
                <span className={`rarity rarity-${row.rarity}`}>{label(RARITIES, row.rarity)}</span>
                {row.isNew && <strong className="new-card">Nova</strong>}
                <span>{row.count === 1 ? "1 cópia" : `${row.count} cópias`}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <nav aria-label="Pacotes da compra">
        <ol>
          {props.openings.map((_, index) => (
            <li key={index}>
              <button
                ref={index === 0 ? props.first : undefined}
                type="button"
                className="secondary"
                onClick={() => props.onPack(index)}
              >
                Pacote {index + 1}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
