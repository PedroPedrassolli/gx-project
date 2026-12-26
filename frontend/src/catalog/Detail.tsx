import type { ReactNode } from "react";
import { CardImage } from "./CardImage.tsx";
import type { CardDetail } from "./api.ts";
import {
  type Language,
  cardText,
  frame,
  displayName,
  IMAGE_WIDTHS,
  levelText,
  pendulumText,
  typeLine,
} from "./cards.ts";
import { eraName } from "../eras/eras.ts";
import { label, ATTRIBUTES, BANLIST, RARITIES } from "./labels.ts";
import { ExternalLink } from "../ExternalLink.tsx";
import { Choices } from "./Choices.tsx";

export function Detail({
  card,
  pending,
  language,
  packs,
  onLanguage,
  now,
}: {
  card: CardDetail;
  pending?: "loading" | "failed";
  language: Language;
  packs: Map<number, string>;
  onLanguage?: (language: Language) => void;
  now?: ReactNode;
}) {
  const name = displayName(card, language);
  const other = language === "pt" ? card.name : card.name_pt;
  const monster = card.card_type === "Monster";
  const type = typeLine(card);
  const tags = [
    monster && card.attribute && (
      <li key="attribute" className={`attribute attribute-${card.attribute.toLowerCase()}`}>
        {label(ATTRIBUTES, card.attribute)}
      </li>
    ),
    monster && card.level !== undefined && <li key="level">★ {levelText(card)}</li>,
    card.scale !== undefined && <li key="scale">◆ Escala {card.scale}</li>,
    type && <li key="type">{type}</li>,
    card.era && <li key="era">{eraName(card.era)}</li>,
    card.banlist && (
      <li key="banlist" className="detail-banlist">
        {label(BANLIST, card.banlist)}
      </li>
    ),
  ].filter(Boolean);
  const { text, note } = pending
    ? { text: pending === "failed" ? "Não deu para carregar o texto." : "Carregando o texto…" }
    : cardText(card, language);
  const scaleText = pending ? undefined : pendulumText(card, language);
  return (
    <article className={`detail frame-${frame(card)}`}>
      <div key={card.id} className="detail-image-box">
        <CardImage
          card={card}
          size="m"
          width={IMAGE_WIDTHS.m}
          height={391}
          className="detail-image-thumb"
          alt={card.image === undefined ? `Carta ${name}, sem imagem` : ""}
        />
        <CardImage
          card={card}
          size="m"
          width={IMAGE_WIDTHS.m}
          height={391}
          className="detail-image"
          alt={`Imagem da carta ${name}`}
          zoom
          ifMissing="nothing"
        />
      </div>
      <div className="detail-head">
        <h2 id="detail-title">{name}</h2>
        {other && other !== name && <p className="other-name">{other}</p>}
        {tags.length > 0 && (
          <ul className="detail-tags" aria-label="Sobre a carta">
            {tags}
          </ul>
        )}
      </div>
      {now}
      {scaleText && (
        <>
          <h3 className="text-title">Efeito de Pêndulo</h3>
          <p className="text">{scaleText}</p>
          <h3 className="text-title">Efeito do monstro</h3>
        </>
      )}
      <p className="text">{text}</p>
      {note && <p className="muted">{note}</p>}
      {monster && (
        <dl className="detail-stats">
          <div>
            <dt>ATK</dt>
            <dd>{card.atk ?? "?"}</dd>
          </div>
          <div>
            <dt>DEF</dt>
            <dd>{card.def ?? "?"}</dd>
          </div>
        </dl>
      )}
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
