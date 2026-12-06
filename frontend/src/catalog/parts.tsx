import type { ReactNode } from "react";
import { CardImage } from "./CardImage.tsx";
import {
  IMAGE_WIDTHS,
  cardText,
  displayName,
  frame,
  typeLine,
  type CardDetail,
  type CardSummary,
  type Language,
} from "./cards.ts";
import { ATTRIBUTES, BANLIST, RARITIES, label } from "./labels.ts";
import { ExternalLink } from "../ExternalLink.tsx";

export function Stats({ card }: { card: CardSummary }) {
  if (card.card_type !== "Monster") return null;
  return (
    <span className="stats">
      <span className={`attribute attribute-${card.attribute?.toLowerCase()}`}>
        {label(ATTRIBUTES, card.attribute)}
      </span>
      <span>★ {card.level}</span>
      <span>
        ATK {card.atk ?? "?"} / DEF {card.def ?? "?"}
      </span>
    </span>
  );
}

export function Thumb({ card }: { card: CardSummary }) {
  return (
    <span className="thumb">
      <CardImage card={card} size="p" width={56} height={82} lazy />
    </span>
  );
}

type FieldProps = {
  id: string;
  title: string;
  value: string;
  onChange: (value: string) => void;
  options?: Record<string, string>;
  all?: string;
};

export function Field({ id, title, value, onChange, options, all = "Todos" }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{title}</label>
      {options ? (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
          {all && <option value="">{all}</option>}
          {Object.entries(options).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type="number"
          min="0"
          step="100"
          inputMode="numeric"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}

export function Choices(props: {
  name: string;
  title: string;
  value: string;
  options: Record<string, string>;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="field wide">
      <legend>{props.title}</legend>
      {Object.entries(props.options).map(([value, text]) => (
        <label key={value} className="choice">
          <input
            type="radio"
            name={props.name}
            value={value}
            checked={props.value === value}
            onChange={() => props.onChange(value)}
          />
          {text}
        </label>
      ))}
    </fieldset>
  );
}

export function Detail({
  card,
  pending,
  language,
  packs,
  onLanguage,
}: {
  card: CardDetail;
  pending?: "loading" | "failed";
  language: Language;
  packs: Map<number, string>;
  onLanguage?: (language: Language) => void;
}) {
  const other = language === "pt" ? card.name : card.name_pt;
  const { text, note } = pending
    ? { text: pending === "failed" ? "Não deu para carregar o texto." : "Carregando o texto…" }
    : cardText(card, language);
  return (
    <article className={`detail frame-${frame(card)}`}>
      <h2 id="detail-title">{displayName(card, language)}</h2>
      {other && other !== displayName(card, language) && <p className="other-name">{other}</p>}
      <div key={card.id} className="detail-image-box">
        <CardImage
          card={card}
          size="m"
          width={IMAGE_WIDTHS.m}
          height={391}
          className="detail-image-thumb"
          alt={card.image === undefined ? `Carta ${displayName(card, language)}, sem imagem` : ""}
        />
        <CardImage
          card={card}
          size="m"
          width={IMAGE_WIDTHS.m}
          height={391}
          className="detail-image"
          alt={`Imagem da carta ${displayName(card, language)}`}
          zoom
          ifMissing="nothing"
        />
      </div>
      <p className="type-line">{typeLine(card)}</p>
      <Stats card={card} />
      {card.banlist && <p className="badge">{label(BANLIST, card.banlist)}</p>}
      <p className="text">{text}</p>
      {note && <p className="muted">{note}</p>}
      {onLanguage && (
        <Choices
          name="language"
          title="Texto das cartas"
          value={language}
          options={{ pt: "Português", en: "Inglês" }}
          onChange={(value) => onLanguage(value as Language)}
        />
      )}
      {card.name_in_game && <p className="muted">No jogo: {card.name_in_game}</p>}
      {card.packs && (
        <>
          <h3>Pacotes</h3>
          <ul className="packs">
            {card.packs.map((item) => (
              <li key={item.id}>
                {packs.get(item.id)} · {label(RARITIES, item.rarity)}
              </li>
            ))}
          </ul>
        </>
      )}
      {card.source && (
        <p className="muted">
          Dados da <ExternalLink href={card.source}>Yugipedia</ExternalLink> (CC BY-SA).
        </p>
      )}
    </article>
  );
}

export function CardTile({
  card,
  language,
  selected = false,
  onSelect,
  children,
  missing = false,
  priority = false,
}: {
  card: CardSummary;
  language: Language;
  selected?: boolean;
  onSelect?: () => void;
  children?: ReactNode;
  missing?: boolean;
  priority?: boolean;
}) {
  const ban = card.banlist && <span className="badge">{label(BANLIST, card.banlist)}</span>;
  const className = `card-tile frame-${frame(card)}${missing ? " missing" : ""}`;
  const content = (
    <>
      <span className="tile-name">{displayName(card, language)}</span>
      <span className="tile-art">
        <CardImage
          card={card}
          size="m"
          width={IMAGE_WIDTHS.m}
          height={391}
          lazy
          priority={priority}
        />
        {(ban || children) && (
          <span className="tile-marks">
            {ban}
            {children}
          </span>
        )}
      </span>
    </>
  );
  if (!onSelect) return <span className={className}>{content}</span>;
  return (
    <button
      type="button"
      className={className}
      aria-current={selected || undefined}
      onClick={onSelect}
    >
      {content}
    </button>
  );
}
