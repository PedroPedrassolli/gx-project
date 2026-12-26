import { Link } from "react-router";
import { CardImage } from "../catalog/CardImage.tsx";
import type { CardSummary } from "../catalog/api.ts";
import { eraName, FIRST_ERA } from "../eras/eras.ts";
import { formatNumber } from "../format.ts";
import { nextCharacter, rematchCharacter, type Character } from "../characters/api.ts";

export function ChallengerHero({
  characters,
  friends = true,
  card: showCard = true,
}: {
  characters: Character[] | undefined;
  friends?: boolean;
  card?: boolean;
}) {
  if (!characters) return <div className="home-hero loading" aria-hidden="true" />;
  const next = nextCharacter(characters);
  const rival = next ?? rematchCharacter(characters);
  if (!rival) return null;
  const card: CardSummary | undefined = rival.signature;
  const cardName = card && (card.name_pt ?? card.name);
  return (
    <section className="home-hero" aria-labelledby="hero-title">
      {card && (
        <span className="hero-backdrop card-art" aria-hidden="true">
          <CardImage
            card={card}
            size="m"
            width={268}
            height={391}
            sizes="(width >= 60rem) 62rem, 131vw"
            ifMissing="nothing"
          />
        </span>
      )}
      {card && showCard && (
        <span className="hero-card">
          <CardImage
            card={card}
            size="m"
            width={268}
            height={391}
            sizes="(width >= 36rem) 11rem, 6.5rem"
            priority
          />
        </span>
      )}
      <div className="hero-text">
        {next ? (
          <>
            <h2 id="hero-title" aria-label={`Próximo desafiante: ${next.name}`}>
              <span className="hero-kicker">
                {next.era === FIRST_ERA ? "Próximo desafiante" : `Próximo no ${eraName(next.era)}`}
              </span>
              <span className="hero-name">{next.name}</span>
            </h2>
            <p className="muted">{next.description}</p>
            {cardName && <p className="hero-prize">A primeira vitória dá a carta {cardName}.</p>}
          </>
        ) : (
          <>
            <h2 id="hero-title">
              <span className="hero-kicker">Você venceu todos os personagens</span>
            </h2>
            <p className="muted">
              Que tal uma revanche contra {rival.name}? Toda vitória: +{formatNumber(rival.bonus)}{" "}
              DP.
            </p>
          </>
        )}
      </div>
      <p className="actions hero-actions">
        <Link className="cta" to={`/personagens?duelar=${rival.id}`}>
          {next ? "Duelar" : "Revanche"} contra {rival.name}
        </Link>
        <Link className="cta secondary" to="/personagens">
          Todos os bots
        </Link>
        {friends && (
          <Link className="cta secondary" to="/salas">
            Duelar com amigos
          </Link>
        )}
      </p>
    </section>
  );
}
