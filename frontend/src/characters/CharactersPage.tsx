import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { useSession } from "../account/session.ts";
import { catalogQuery } from "../catalog/data.ts";
import { useDecks } from "../decks/api.ts";
import { LoadError, SignInFirst } from "../PageNotice.tsx";
import { MaintenanceNotice, useMaintenance } from "../Maintenance.tsx";
import { LeaveRoomDialog } from "../rooms/LeaveRoomDialog.tsx";
import { byGroup, nextCharacter, useCharacters, type Character } from "./api.ts";
import { preloadDuelPage } from "../duel/preload.ts";
import { CharacterItem } from "./CharacterItem.tsx";
import { DeckDialog } from "./DeckDialog.tsx";
import { RecipeDialog } from "./RecipeDialog.tsx";

// Os personagens para duelar contra o computador (escopo 3.10; ADR 0013), na ordem em que são
// liberados. "Duelar" abre o modal do deck; o endereço guarda quem foi escolhido
// (?duelar=chumley), para o "Duelar de novo" do resultado abrir direto o modal.
export function CharactersPage() {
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
      void preloadDuelPage();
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
