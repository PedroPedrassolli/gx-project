import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { useSession } from "../account/api.ts";
import { catalogQuery } from "../catalog/api.ts";
import { useDecks } from "../decks/api.ts";
import { LoadError } from "../LoadError.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { MaintenanceNotice } from "../Maintenance.tsx";
import { useMaintenance } from "../useMaintenance.ts";
import { LeaveRoomDialog } from "../rooms/LeaveRoomDialog.tsx";
import { EraTabs } from "../eras/EraTabs.tsx";
import { FIRST_ERA } from "../eras/eras.ts";
import {
  beatenByEra,
  byGroup,
  nextCharacter,
  pickGroup,
  trailOf,
  useCharacters,
  type Character,
} from "./api.ts";
import { preloadDuelPage } from "../duel/preload.ts";
import { CharacterItem } from "./CharacterItem.tsx";
import { DeckDialog } from "./DeckDialog.tsx";
import { RecipeDialog } from "./RecipeDialog.tsx";
import { StarterDeck } from "./StarterDeck.tsx";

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
  const all = data?.characters ?? [];
  const era = trailOf(all, params.get("epoca") ?? chosen?.era);
  const eraBonus = all[0]?.era_bonus ?? 0;
  const trail = all.filter((character) => character.era === era);
  const next = nextCharacter(trail);
  const starter = data?.starters.find((each) => each.era === era);
  const groups = byGroup(trail);
  const shown = pickGroup(groups, [params.get("grupo"), chosen?.group.id, next?.group.id]);
  const asking = Boolean(session.data?.room && !session.data.duel && !replace);
  const setParam = (name: string, value: string | null, replaceEntry = false) =>
    setParams(
      (old) => {
        const query = new URLSearchParams(old);
        if (value === null) query.delete(name);
        else query.set(name, value);
        return query;
      },
      { replace: replaceEntry },
    );
  const closeDuel = () => {
    setReplace(false);
    setParam("duelar", null, true);
  };

  return (
    <main className="page characters-page">
      <h1>Personagens</h1>
      <p className="lead">
        Duele com os decks do anime. Cada época tem a sua trilha, e todas já começam abertas. Vencer
        um libera o próximo, e a primeira vitória dá a carta dele.
      </p>
      <LoadError what="os personagens" query={characters} />
      {era && shown && (
        <>
          <EraTabs
            value={era}
            notes={beatenByEra(all)}
            onChange={(value) => setParams({ epoca: value }, { replace: true })}
          />
          {starter && (
            <StarterDeck
              key={starter.era}
              starter={starter}
              rival={next}
              onDuel={() => next && setParam("duelar", next.id)}
            />
          )}
          {era !== FIRST_ERA && eraBonus > 0 && (
            <p className="era-tip">
              <strong>Deck velho, prêmio maior.</strong> Cada época que o seu deck fica atrás do
              rival soma {eraBonus}% ao prêmio da vitória.
            </p>
          )}
          <div className="group-tabs" role="group" aria-label="Grupos de personagens">
            {groups.map((group) => {
              const beaten = group.characters.filter((item) => item.status === "beaten").length;
              const count = `${beaten} de ${group.characters.length}`;
              const hasNext = group.id === next?.group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  className={hasNext ? "has-next" : undefined}
                  aria-pressed={group.id === shown.id}
                  aria-label={`${group.short} ${count} vencidos${hasNext ? ", com o próximo desafio" : ""}`}
                  onClick={() => setParam("grupo", group.id, true)}
                >
                  <span className="group-tab-name">{group.short}</span>{" "}
                  <span className="group-tab-count">{count}</span>
                </button>
              );
            })}
          </div>
          <section aria-labelledby={`grupo-${shown.id}`}>
            <h2 id={`grupo-${shown.id}`}>{shown.name}</h2>
            <ol className="characters" start={shown.characters[0]?.position}>
              {shown.characters.map((character) => (
                <CharacterItem
                  key={character.id}
                  character={character}
                  next={character.id === next?.id}
                  onDuel={() => setParam("duelar", character.id)}
                  onRecipe={() => setRecipeFor(character)}
                />
              ))}
            </ol>
          </section>
        </>
      )}
      {chosen && asking && (
        <LeaveRoomDialog
          then={`duelar contra ${chosen.name}`}
          confirm="duelar"
          onConfirm={() => setReplace(true)}
          onClose={closeDuel}
        />
      )}
      {chosen && !asking && !decks.isLoading && (
        <DeckDialog character={chosen} query={decks} replace={replace} onClose={closeDuel} />
      )}
      {recipeFor && <RecipeDialog character={recipeFor} onClose={() => setRecipeFor(null)} />}
    </main>
  );
}
