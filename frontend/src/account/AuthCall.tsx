import { CARD_RANGE } from "../brand.ts";
import { CardImage } from "../catalog/CardImage.tsx";

const FAN = [21844576, 35809262, 58932615];

export function AuthCall() {
  return (
    <div className="sign-in-call">
      <p className="sign-in-headline">Duele com as cartas {CARD_RANGE}</p>
      <p className="lead">
        Monte seu deck e enfrente os personagens do anime ou os seus amigos, direto no navegador.
      </p>
      <ul className="sign-in-fan" aria-hidden="true">
        {FAN.map((image) => (
          <li key={image}>
            <CardImage card={{ image }} size="m" width={268} height={391} lazy />
          </li>
        ))}
      </ul>
    </div>
  );
}
