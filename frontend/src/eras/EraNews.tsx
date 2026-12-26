import { Link } from "react-router";
import { PERSONAL } from "../browserData.ts";
import { usePreference } from "../preferences.ts";

const NEWS = "dm";

export function EraNews() {
  const [seen, setSeen] = usePreference(PERSONAL.eraNews, (stored) => stored ?? "");
  if (seen === NEWS) return null;
  return (
    <section className="era-news" aria-labelledby="era-news-title">
      <div>
        <h2 id="era-news-title">Chegou a era DM</h2>
        <p>
          O começo de tudo agora tem a própria seção: rivais novos, da Téa ao Marik, e os pacotes do
          DM separados na loja.
        </p>
      </div>
      <p className="actions">
        <Link className="cta" to="/personagens?epoca=dm">
          Ver os rivais novos
        </Link>
        <button type="button" className="cta secondary" onClick={() => setSeen(NEWS)}>
          Fechar
        </button>
      </p>
    </section>
  );
}
