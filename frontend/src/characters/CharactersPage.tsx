import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router";
import { isConflict } from "../api.ts";
import { SESSION_KEY, useSession } from "../account/session.ts";
import { CardImage } from "../catalog/CardImage.tsx";
import { IMAGE_WIDTHS, displayName } from "../catalog/cards.ts";
import { catalogQuery, useCatalog } from "../catalog/data.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { useDecks, type DeckSummary } from "../decks/api.ts";
import { deckSizeProblem } from "../decks/deck.ts";
import { LoadError, SignInFirst } from "../PageNotice.tsx";
import { usePageTitle } from "../pageTitle.ts";
import { MaintenanceNotice, useMaintenance } from "../Maintenance.tsx";
import { LeaveRoomDialog } from "../rooms/LeaveRoomDialog.tsx";
import {
  byGroup,
  charactersKey,
  createRecipe,
  nextCharacter,
  startDuel,
  useCharacters,
  type Character,
} from "./api.ts";
import { PERSONAL } from "../browserData.ts";

// Os personagens para duelar contra o computador (escopo 3.10; ADR 0013), na ordem em que são
// liberados. "Duelar" abre o modal do deck; o endereço guarda quem foi escolhido
// (?duelar=chumley), para o "Duelar de novo" do resultado abrir direto o modal.
export function CharactersPage() {
  usePageTitle("Personagens");
  const session = useSession();
  const user = session.data?.user;
  const characters = useCharacters(Boolean(user));
  const decks = useDecks(Boolean(user));
  const [params, setParams] = useSearchParams();
  const [recipeFor, setRecipeFor] = useState<Character | null>(null);
  const [replace, setReplace] = useState(false);
  const charactersOff = useMaintenance("characters");
  const client = useQueryClient();
  // Com os personagens na tela, enquanto o jogador escolhe, chega o que o duelo vai usar: o
  // catálogo (nome e imagem das cartas da mesa) e o código da tela do duelo. A mesa abre
  // pronta (GXP-107), sem disputar a rede com as imagens da página.
  const listed = characters.isSuccess;
  useEffect(() => {
    if (!listed) return;
    const timer = setTimeout(() => {
      void client.prefetchQuery(catalogQuery);
      void import("../duel/DuelPage.tsx");
    }, 1500);
    return () => clearTimeout(timer);
  }, [client, listed]);

  if (charactersOff) return <MaintenanceNotice title="Personagens" message={charactersOff} />;
  if (session.isSuccess && !user) {
    return <SignInFirst title="Personagens" reason="para duelar contra os personagens" />;
  }
  const data = characters.data;
  const chosen = data?.characters.find(
    (character) => character.id === params.get("duelar") && character.status !== "locked",
  );
  const next = data && nextCharacter(data.characters);
  const asking = Boolean(session.data?.room && !session.data.duel && !replace);
  const closeDuel = () => {
    setReplace(false);
    setParams({}, { replace: true });
  };

  return (
    <main className="page characters-page">
      <h1>Personagens</h1>
      <p className="lead">
        Duele contra o computador com os decks dos personagens do anime. Vencer um libera o próximo,
        e a primeira vitória contra cada um dá a carta dele.
      </p>
      {characters.isError && (
        <LoadError
          what="os personagens"
          error={characters.error}
          onRetry={() => void characters.refetch()}
        />
      )}
      {data &&
        byGroup(data.characters).map((group) => (
          <section key={group.id} aria-labelledby={`grupo-${group.id}`}>
            <h2 id={`grupo-${group.id}`}>{group.name}</h2>
            <ol className="characters" start={group.characters[0]?.position}>
              {group.characters.map((character) => (
                <CharacterItem
                  key={character.id}
                  character={character}
                  next={character.id === next?.id}
                  onDuel={() => setParams({ duelar: character.id })}
                  onRecipe={() => setRecipeFor(character)}
                />
              ))}
            </ol>
          </section>
        ))}
      {chosen && asking && (
        <LeaveRoomDialog
          then={`duelar contra ${chosen.name}`}
          confirm="duelar"
          onConfirm={() => setReplace(true)}
          onClose={closeDuel}
        />
      )}
      {chosen && !asking && (
        <DeckDialog character={chosen} decks={decks.data} replace={replace} onClose={closeDuel} />
      )}
      {recipeFor && <RecipeDialog character={recipeFor} onClose={() => setRecipeFor(null)} />}
    </main>
  );
}

// Um degrau da escada (GXP-134): o número (ou o ✓ de quem já foi vencido), a carta do prêmio
// grande e o texto. O próximo a vencer ganha o destaque.
function CharacterItem(props: {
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

function savedDeck() {
  try {
    return localStorage.getItem(PERSONAL.charactersDeck) ?? "";
  } catch {
    return "";
  }
}

// O modal do deck: escolhe com qual deck duelar e começa. Lembra o último deck usado neste
// navegador.
function DeckDialog(props: {
  character: Character;
  decks: DeckSummary[] | undefined;
  replace: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const client = useQueryClient();
  const [deckId, setDeckId] = useState(savedDeck);
  const decks = props.decks ?? [];
  const chosen = decks.some((deck) => String(deck.id) === deckId)
    ? deckId
    : String(decks[0]?.id ?? "");
  // Com outro duelo em andamento ou com um deck que já não vale pela contagem, o duelo não
  // começa; o modal diz o porquê e leva aonde resolver (GXP-117).
  const duel = useSession().data?.duel;
  const chosenDeck = decks.find((deck) => String(deck.id) === chosen);
  const problem = chosenDeck && deckSizeProblem(chosenDeck.counts);
  const start = useMutation({
    mutationFn: () => startDuel(props.character.id, chosen, props.replace),
    onSuccess: (matchId) => {
      try {
        localStorage.setItem(PERSONAL.charactersDeck, chosen);
      } catch {
        // Sem armazenamento (aba anônima, por exemplo): na próxima, o primeiro deck.
      }
      client.invalidateQueries({ queryKey: charactersKey });
      client.invalidateQueries({ queryKey: SESSION_KEY });
      navigate(`/duelo/${matchId}`);
    },
    onError: (error) => {
      if (isConflict(error)) void client.invalidateQueries({ queryKey: SESSION_KEY });
    },
  });

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="duel-dialog deck-dialog"
      closedby="any"
      aria-labelledby="deck-dialog-title"
      onClose={props.onClose}
    >
      <h2 id="deck-dialog-title">Duelar contra {props.character.name}</h2>
      <p className="hint">
        Deck dele: {props.character.deck}. Sem relógio e sem banlist, dos dois lados.
      </p>
      {props.decks && decks.length === 0 ? (
        <p>
          Você ainda não tem deck. <Link to="/decks">Monte um deck</Link> para duelar.
        </p>
      ) : (
        <form
          id="deck-form"
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            start.mutate();
          }}
        >
          <div className="form-field">
            <label htmlFor="character-deck">Seu deck</label>
            <select
              id="character-deck"
              value={chosen}
              onChange={(event) => setDeckId(event.target.value)}
            >
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>
          </div>
          {duel ? (
            <p id="deck-reason" className="hint">
              Termine o duelo em andamento antes de começar outro.{" "}
              <Link to={`/duelo/${duel.match_id}`}>Voltar para a mesa</Link>
            </p>
          ) : (
            problem &&
            chosenDeck && (
              <p id="deck-reason" className="hint">
                {problem} <Link to={`/decks/${chosenDeck.id}`}>Abrir no Deck Edit</Link>
              </p>
            )
          )}
          {start.error && (
            <p role="alert" className="form-error">
              {start.error.message}
            </p>
          )}
        </form>
      )}
      <p className="actions">
        {decks.length > 0 && (
          <button
            type="submit"
            form="deck-form"
            className="cta"
            disabled={start.isPending || Boolean(duel || problem)}
            aria-describedby={duel || problem ? "deck-reason" : undefined}
          >
            {start.isPending ? "Começando…" : "Começar o duelo"}
          </button>
        )}
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
          Cancelar
        </button>
      </p>
    </dialog>
  );
}

// A receita (GXP-154), como no Link Evolution: o deck do personagem vencido vira um deck seu,
// com as cartas que você tem. Depois de criar, o modal diz o que falta e em que pacote sai.
function RecipeDialog(props: { character: Character; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const client = useQueryClient();
  const catalog = useCatalog();
  const [language] = useCardLanguage();
  const create = useMutation({
    mutationFn: () => createRecipe(props.character.id),
    onSuccess: () => client.invalidateQueries({ queryKey: ["decks"] }),
  });
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const recipe = create.data;
  const missing = recipe?.missing ?? [];
  const total = missing.reduce((sum, item) => sum + item.quantity, 0);
  const cardName = (id: number) => {
    const card = catalog.data?.byId.get(id);
    return card ? displayName(card, language) : `Carta ${id}`;
  };
  return (
    <dialog
      ref={dialog}
      className="duel-dialog deck-dialog"
      closedby="any"
      aria-labelledby="recipe-title"
      onClose={props.onClose}
    >
      <h2 id="recipe-title">Receita: {props.character.deck}</h2>
      {!recipe ? (
        <p className="hint">
          Cria um deck novo com as cartas desse deck que você tem. As que faltarem aparecem aqui,
          com o pacote onde saem.
        </p>
      ) : (
        <>
          <p role="status">Deck criado: {recipe.name}.</p>
          {total === 0 ? (
            <p>Você tem todas as cartas do deck.</p>
          ) : (
            <>
              <h3 id="recipe-missing">Faltam {total === 1 ? "1 carta" : `${total} cartas`}</h3>
              <ul className="recipe-missing" aria-labelledby="recipe-missing">
                {missing.map((item) => (
                  <li key={item.card_id}>
                    {cardName(item.card_id)}{" "}
                    <span className="hint">
                      ({item.quantity === 1 ? "1 cópia" : `${item.quantity} cópias`},{" "}
                      {item.packs.length > 0
                        ? `sai em ${item.packs.map((pack) => pack.name).join(", ")}`
                        : "não sai em pacote"}
                      )
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {create.error && (
        <p role="alert" className="form-error">
          {create.error.message}
        </p>
      )}
      <p className="actions">
        {recipe ? (
          <Link className="cta" to={`/decks/${recipe.deck_id}`}>
            Abrir no Deck Edit
          </Link>
        ) : (
          <button
            type="button"
            className="cta"
            disabled={create.isPending}
            onClick={() => create.mutate()}
          >
            {create.isPending ? "Criando…" : "Criar o deck"}
          </button>
        )}
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
          {recipe ? "Fechar" : "Cancelar"}
        </button>
      </p>
    </dialog>
  );
}
