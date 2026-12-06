import { CardImage } from "../catalog/CardImage.tsx";
import { displayName } from "../catalog/cards.ts";
import type { FieldCard, HandCard } from "./api.ts";
import type { Props } from "./boardTypes.ts";

export function CardView(props: Props & { card: FieldCard | HandCard; place: string }) {
  const { card } = props;
  const defense = "defense" in card && card.defense;
  if (!card.code) {
    return (
      <span
        className={defense ? "card back defense" : "card back"}
        role="img"
        aria-label="Carta virada para baixo"
      />
    );
  }

  const code = card.code;
  const data = props.cards.get(code);
  const name = data ? displayName(data, props.language) : `Carta ${code}`;
  const faceDown = "face_down" in card && card.face_down;
  const revealed = "public" in card && card.public;
  const monster =
    "atk" in card && card.atk !== undefined && data?.card_type === "Monster" ? card : null;
  const label = [
    name,
    faceDown && "virada para baixo",
    defense && "em defesa",
    revealed && "revelada",
    monster && `ATK ${monster.atk}`,
    typeof monster?.def === "number" && `DEF ${monster.def}`,
  ];
  return (
    <>
      <button
        type="button"
        className={["card", defense && "defense", faceDown && "face-down", revealed && "revealed"]
          .filter(Boolean)
          .join(" ")}
        aria-label={label.filter(Boolean).join(", ")}
        onClick={() => (props.onCardAt ? props.onCardAt(props.place, code) : props.onCard(code))}
      >
        <CardImage
          card={data}
          size="p"
          width={56}
          height={82}
          nameIfMissing={data ? name : undefined}
        />
      </button>
      {monster && (
        <span className={defense ? "card-stats def" : "card-stats"} aria-hidden="true">
          {defense ? monster.def : monster.atk}
        </span>
      )}
    </>
  );
}
