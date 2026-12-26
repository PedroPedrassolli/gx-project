import { Link } from "react-router";
import { ArtHead } from "../ArtHead.tsx";
import type { Pack } from "../catalog/api.ts";
import { eraName } from "../eras/eras.ts";
import { packTheme } from "../shop/packTheme.ts";
import type { Progress } from "./api.ts";
import { isComplete, missingText } from "./packs.ts";
import { progressText } from "./progressText.ts";

export function OpenPack({ pack, progress }: { pack: Pack; progress: Progress }) {
  const complete = isComplete(progress);
  return (
    <section
      className={`open-pack ${packTheme(pack.position)}${complete ? " complete" : ""}`}
      aria-labelledby="pack-title"
    >
      <ArtHead
        id="pack-title"
        kicker={`Pacote · ${eraName(pack.era)}`}
        name={pack.name}
        art={{ image: pack.cover_image }}
      />
      <div className="open-pack-info">
        <p className="open-pack-count">
          <span>Você tem {progressText(progress)}</span> <strong>{missingText(progress)}</strong>
        </p>
        <progress value={progress.owned} max={progress.cards} aria-hidden="true" />
        <p className="open-pack-links">
          <Link
            className="cta secondary"
            to={`/colecao/pacotes?epoca=${pack.era}#pacote-${pack.id}`}
          >
            Todos os pacotes
          </Link>
          <Link className="cta secondary" to={`/loja?busca=${encodeURIComponent(pack.name)}`}>
            Ver na loja
          </Link>
        </p>
      </div>
    </section>
  );
}
