import { CardImage } from "../catalog/CardImage.tsx";
import type { DuelEvent, HandCard, Side } from "./api.ts";
import { targetPlaces } from "./actionable.ts";
import type { Pile, Props } from "./boardTypes.ts";
import { CardView } from "./CardView.tsx";

export function SideArea(
  props: Props & { side: Side; opponent?: boolean; onPile: (pile: Pile) => void },
) {
  const { side } = props;
  const name = props.names[side.team] ?? "Duelista";
  const team = side.team;
  const label = (pile: string, own: string) => (props.opponent ? `${pile} de ${name}` : own);
  // data-actionable só onde há carta para usar (o atributo some quando é falso); data-target
  // nos alvos do último elo da corrente (GXP-149).
  const lit = (place: string) => props.actionable?.has(`${team}-${place}`) || undefined;
  const targets = targetPlaces(props.chain);
  const aimed = (place: string) => targets.has(`${team}-${place}`) || undefined;
  const open = (title: string, cards: HandCard[], location: number) => () =>
    props.onPile({
      title,
      cards: cards
        .map((card, index) => ({ card, place: `${team}-${location}-${index}` }))
        .reverse(),
    });
  const field = (
    <div className="field-grid">
      <div
        className="zone field-zone pile-field"
        role="group"
        aria-label={`Campo de ${name}`}
        data-actionable={lit("8-5")}
        data-target={aimed("8-5")}
      >
        {side.field_spell && <CardView {...props} card={side.field_spell} place={`${team}-8-5`} />}
      </div>
      <ol className="zones monster-row" aria-label={`Monstros de ${name}`}>
        {side.monsters.map((card, index) => (
          <li
            key={index}
            className="zone"
            data-place={`${team}-4-${index}`}
            data-actionable={lit(`4-${index}`)}
            data-target={aimed(`4-${index}`)}
          >
            {card && <CardView {...props} card={card} place={`${team}-4-${index}`} />}
          </li>
        ))}
      </ol>
      <ol className="zones spell-row" aria-label={`Magias e armadilhas de ${name}`}>
        {side.spells.map((card, index) => (
          <li
            key={index}
            className="zone"
            data-place={`${team}-8-${index}`}
            data-actionable={lit(`8-${index}`)}
            data-target={aimed(`8-${index}`)}
          >
            {card && <CardView {...props} card={card} place={`${team}-8-${index}`} />}
          </li>
        ))}
      </ol>
      <PileButton
        {...props}
        className="pile-grave"
        place={`${team}-16`}
        lit={lit("16")}
        aimed={aimed("16")}
        label={label("Cemitério", "Seu cemitério")}
        pile={side.grave}
        onOpen={open(label("Cemitério", "Seu cemitério"), side.grave, 16)}
      />
      <div
        className="zone pile pile-deck"
        role="group"
        data-actionable={lit("1")}
        aria-label={`${label("Deck", "Seu deck")}, ${count(side.deck)}`}
      >
        {side.deck > 0 && <span className="card back" aria-hidden="true" />}
        <span className="pile-count" aria-hidden="true">
          {side.deck}
        </span>
      </div>
      {side.extra_cards ? (
        <PileButton
          {...props}
          className="pile-extra"
          lit={lit("64")}
          label="Seu Extra"
          pile={side.extra_cards}
          hideTop
          onOpen={open("Seu Extra", side.extra_cards, 64)}
        />
      ) : (
        <div
          className="zone pile pile-extra"
          role="group"
          aria-label={`${label("Extra", "Seu Extra")}, ${count(side.extra)}`}
        >
          {side.extra > 0 && <span className="card back" aria-hidden="true" />}
          <span className="pile-count" aria-hidden="true">
            {side.extra}
          </span>
        </div>
      )}
    </div>
  );
  const hand = (
    <ol className="hand" aria-label={props.opponent ? `Mão de ${name}` : "Sua mão"}>
      {side.hand.map((card, index) => (
        <li key={index} data-actionable={lit(`2-${index}`)}>
          <CardView {...props} card={card} place={`${team}-2-${index}`} />
        </li>
      ))}
    </ol>
  );
  const info = (
    <div className="side-info">
      <strong>{name}</strong>
      {props.emotes?.has(team) && (
        <span className="emote" role="status">
          {props.emotes.get(team)}
        </span>
      )}
      <span className="lp" data-lp={team}>
        PV {side.lp}
        <LpChange event={props.lpChanges?.get(team)} />
      </span>
      <button
        type="button"
        className="pile-banished"
        data-actionable={lit("32")}
        data-target={aimed("32")}
        onClick={open(label("Cartas banidas", "Suas cartas banidas"), side.banished, 32)}
      >
        Banidas {side.banished.length}
      </button>
    </div>
  );
  return (
    <section className={props.opponent ? "side opponent" : "side"} aria-label={`Lado de ${name}`}>
      {props.opponent ? (
        <>
          {info}
          {hand}
          {field}
        </>
      ) : (
        <>
          {field}
          {hand}
          {info}
        </>
      )}
    </section>
  );
}

const count = (total: number) => (total === 1 ? "1 carta" : `${total} cartas`);

// Cemitério ou Extra: a carta de cima à vista (no cemitério) e a quantidade; o toque abre
// a lista.
function PileButton(
  props: Props & {
    className: string;
    label: string;
    pile: HandCard[];
    hideTop?: boolean;
    place?: string;
    // Tem carta para usar nesta pilha (brilha) ou alvo do último elo (GXP-149).
    lit?: boolean;
    aimed?: boolean;
    onOpen: () => void;
  },
) {
  const top = props.hideTop ? undefined : props.pile.at(-1)?.code;
  return (
    <button
      type="button"
      className={`zone pile ${props.className}`}
      data-place={props.place}
      data-actionable={props.lit}
      data-target={props.aimed}
      aria-label={`${props.label}, ${count(props.pile.length)}`}
      onClick={props.onOpen}
    >
      {top ? (
        <TopCard {...props} code={top} />
      ) : (
        props.pile.length > 0 && <span className="card back" aria-hidden="true" />
      )}
      <span className="pile-count" aria-hidden="true">
        {props.pile.length}
      </span>
    </button>
  );
}

function TopCard(props: Props & { code: number }) {
  return (
    <span className="card" aria-hidden="true">
      <CardImage card={props.cards.get(props.code)} size="p" width={56} height={82} />
    </span>
  );
}

// O PV que mudou sobe e some acima do número (o histórico tem a linha para o leitor de
// tela). A chave é o evento: cada mudança nova é um elemento novo, e a animação roda de novo.
const LP_SIGNS: Record<string, string> = { damage: "−", cost: "−", recover: "+" };

function LpChange({ event }: { event?: DuelEvent }) {
  if (!event) return null;
  const kind = String(event.kind);
  return (
    <span key={event.id} className={`lp-change ${kind}`} aria-hidden="true">
      {LP_SIGNS[kind] ?? ""}
      {Number(event.amount).toLocaleString("pt-BR")}
    </span>
  );
}
