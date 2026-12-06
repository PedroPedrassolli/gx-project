import { useEffect, useRef } from "react";
import { CardImage } from "../catalog/CardImage.tsx";
import { displayName } from "../catalog/cards.ts";
import type { HandCard } from "./api.ts";
import { targetPlaces } from "./actionable.ts";
import type { Pile, Props } from "./boardTypes.ts";

// A lista de uma pilha num diálogo (o <dialog> nativo cuida do foco, do Esc e do fundo).
export function PileDialog(props: Props & { pile: Pile | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (props.pile && !dialog.current?.open) dialog.current?.showModal();
  }, [props.pile]);
  return (
    <dialog
      ref={dialog}
      className="pile-dialog"
      closedby="any"
      aria-labelledby="pile-title"
      onClose={props.onClose}
    >
      {props.pile && (
        <>
          <h2 id="pile-title">
            {props.pile.title} ({props.pile.cards.length})
          </h2>
          {props.pile.cards.length === 0 ? (
            <p>Nenhuma carta.</p>
          ) : (
            <ul className="pile-list">
              {props.pile.cards.map(({ card, place }) => (
                <li
                  key={place}
                  data-actionable={props.actionable?.has(place) || undefined}
                  data-target={targetPlaces(props.chain).has(place) || undefined}
                >
                  <PileCard
                    {...props}
                    card={card}
                    onShow={(code) => {
                      dialog.current?.close();
                      if (props.onCardAt) props.onCardAt(place, code);
                      else props.onCard(code);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          <form method="dialog">
            <button type="submit" autoFocus>
              Fechar
            </button>
          </form>
        </>
      )}
    </dialog>
  );
}

function PileCard(props: Props & { card: HandCard; onShow: (code: number) => void }) {
  const code = props.card.code;
  if (!code) return <span className="pile-card">Carta virada para baixo</span>;
  const data = props.cards.get(code);
  return (
    <button type="button" className="pile-card" onClick={() => props.onShow(code)}>
      <CardImage card={data} size="p" width={28} height={41} />
      {data ? displayName(data, props.language) : `Carta ${code}`}
    </button>
  );
}
