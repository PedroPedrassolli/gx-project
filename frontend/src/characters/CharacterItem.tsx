import { CardImage } from "../catalog/CardImage.tsx";
import { IMAGE_WIDTHS, displayName } from "../catalog/cards.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { type Character } from "./api.ts";

// Um degrau da escada (GXP-134): o número (ou o ✓ de quem já foi vencido), a carta do prêmio
// grande e o texto. O próximo a vencer ganha o destaque.
export function CharacterItem(props: {
  character: Character;
  next: boolean;
  onDuel: () => void;
  onRecipe: () => void;
}) {
  const { character, onDuel } = props;
  const [language] = useCardLanguage();
  const card = character.signature;
  const cardName = card ? displayName(card, language) : null;
  return (
    <li className={`character ${character.status}${props.next ? " next" : ""}`}>
      {/* O número do degrau só para quem vê: a lista numerada já diz a posição. */}
      <span className="character-step" aria-hidden="true">
        {character.status === "beaten" ? "✓" : character.position}
      </span>
      <span className="character-card">
        <CardImage card={card} size="m" width={IMAGE_WIDTHS.m} height={391} lazy />
      </span>
      <div className="character-text">
        {props.next && <p className="character-next">Próximo desafio</p>}
        <h3>{character.name}</h3>
        <p>{character.description}</p>
        <p className="hint">
          {cardName && <>Primeira vitória: a carta {cardName}. </>}
          Toda vitória: +{character.bonus} DP.
        </p>
      </div>
      <div className="character-action">
        {character.status === "locked" ? (
          <p className="character-lock">{character.unlock_hint}</p>
        ) : (
          <>
            {character.status === "beaten" && (
              <p className="character-wins">
                Vencido {character.wins === 1 ? "1 vez" : `${character.wins} vezes`}
              </p>
            )}
            <button type="button" className="cta" onClick={onDuel}>
              Duelar<span className="visually-hidden"> contra {character.name}</span>
            </button>
            {character.status === "beaten" && (
              <button type="button" className="secondary" onClick={props.onRecipe}>
                Usar como receita
                <span className="visually-hidden"> o deck de {character.name}</span>
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}
