import { useState } from "react";
import { canConfirm, progress, sortOrder } from "./choices.ts";
import {
  cardLabel,
  CardThumb,
  Choice,
  list,
  type PromptCard,
  type PromptProps,
} from "./promptParts.tsx";

export function CardChoice(props: PromptProps) {
  const { prompt, onAnswer } = props;
  const cards = list(prompt, "cards");
  const [chosen, setChosen] = useState<number[]>([]);
  const single = prompt.type !== "select_sum" && Number(prompt.max) === 1;
  const cancel = Boolean(prompt.cancelable) && (
    <Choice label="Cancelar" onClick={() => onAnswer({ cancel: true })} />
  );

  const pick = (index: number) => {
    const marking = !chosen.includes(index);
    setChosen((current) =>
      single ? [index] : marking ? [...current, index] : current.filter((item) => item !== index),
    );
    if (marking) show(props, cards[index]);
  };
  const must = list(prompt, "must");
  return (
    <>
      {must.length > 0 && (
        <p>Já entram: {must.map((card) => cardLabel(card, props)).join(", ")}.</p>
      )}
      <PickList
        {...props}
        items={cards}
        chosen={chosen}
        type={single ? "radio" : "checkbox"}
        onPick={pick}
      />
      {!single && (
        <p className="pick-count" aria-live="polite">
          {progress(prompt, chosen)}
        </p>
      )}
      <p className="actions">
        <Choice
          label="Confirmar"
          disabled={!canConfirm(prompt, chosen)}
          onClick={() => onAnswer({ indexes: chosen })}
        />
        {cancel}
      </p>
    </>
  );
}

export function UnselectChoice(props: PromptProps) {
  const { prompt, onAnswer } = props;
  const selectable = list(prompt, "selectable");
  const unselectable = list(prompt, "unselectable");
  const cards = [...selectable, ...unselectable];
  const [chosen, setChosen] = useState<number | null>(null);
  const pick = (index: number) => {
    setChosen(index);
    show(props, cards[index]);
  };
  return (
    <>
      {selectable.length > 0 && (
        <PickList
          {...props}
          items={selectable}
          chosen={chosen === null ? [] : [chosen]}
          type="radio"
          onPick={pick}
        />
      )}
      {unselectable.length > 0 && (
        <>
          <p>Já escolhidas (marque para tirar):</p>
          <PickList
            {...props}
            items={unselectable}
            offset={selectable.length}
            chosen={chosen === null ? [] : [chosen]}
            type="radio"
            onPick={pick}
          />
        </>
      )}
      <p className="actions">
        <Choice
          label={chosen !== null && chosen >= selectable.length ? "Tirar" : "Confirmar"}
          disabled={chosen === null}
          onClick={() => onAnswer({ index: chosen })}
        />
        {prompt.finishable ? (
          <Choice label="Concluir" onClick={() => onAnswer({ index: -1 })} />
        ) : (
          Boolean(prompt.cancelable) && (
            <Choice label="Cancelar" onClick={() => onAnswer({ index: -1 })} />
          )
        )}
      </p>
    </>
  );
}

function PickList(
  props: PromptProps & {
    items: PromptCard[];
    chosen: number[];
    type: "radio" | "checkbox";
    offset?: number;
    onPick: (index: number) => void;
  },
) {
  const offset = props.offset ?? 0;
  return (
    <ul className="picks">
      {props.items.map((card, position) => {
        const index = offset + position;
        return (
          <li key={index}>
            <label>
              <input
                type={props.type}
                name="pick"
                checked={props.chosen.includes(index)}
                onChange={() => props.onPick(index)}
              />
              <CardThumb card={card} cards={props.cards} />
              {cardLabel(card, props)}
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function show(props: PromptProps, card: PromptCard | undefined) {
  if (card && card.code !== 0 && props.cards.has(card.code)) props.onCard?.(card.code);
}

export function SortChoice(props: PromptProps) {
  const { prompt, onAnswer } = props;
  const cards = list(prompt, "cards");
  const [taps, setTaps] = useState<number[]>([]);
  return (
    <>
      <p>
        {prompt.type === "sort_chain"
          ? "Toque nos efeitos na ordem em que entram na corrente."
          : "Toque nas cartas na ordem: a primeira fica em cima."}
      </p>
      <p className="actions">
        {cards.map((card, index) => {
          const position = taps.indexOf(index);
          return (
            <Choice
              key={index}
              label={`${position >= 0 ? `${position + 1}º: ` : ""}${cardLabel(card, props)}`}
              disabled={position >= 0}
              onClick={() => {
                setTaps([...taps, index]);
                show(props, card);
              }}
            />
          );
        })}
      </p>
      <p className="actions">
        <Choice
          label="Confirmar"
          disabled={taps.length < cards.length}
          onClick={() => onAnswer({ order: sortOrder(taps, cards.length) })}
        />
        {taps.length > 0 && <Choice label="Recomeçar" onClick={() => setTaps([])} />}
        <Choice label="Deixar como está" onClick={() => onAnswer({})} />
      </p>
    </>
  );
}
