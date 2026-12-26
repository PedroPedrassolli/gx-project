import { Link } from "react-router";
import { EraTabs } from "../eras/EraTabs.tsx";
import { eraName, type EraId } from "../eras/eras.ts";
import { OptionCard } from "../OptionCard.tsx";
import { beatenByEra, recipeStatus, useRecipeStock, type Character } from "./api.ts";

export function RecipePicker(props: {
  characters: Character[];
  listed: Character[];
  era: EraId;
  picked: Character | undefined;
  onEra: (era: EraId) => void;
  onPick: (id: string) => void;
}) {
  const { era } = props;
  const stock = useRecipeStock();
  return (
    <>
      <EraTabs
        value={era}
        notes={beatenByEra(props.characters)}
        onChange={(value) => value && props.onEra(value)}
      />
      {props.listed.length === 0 ? (
        <p>
          Você ainda não venceu nenhum personagem da época {eraName(era)}. Vença um em{" "}
          <Link to={`/personagens?epoca=${era}`}>Personagens</Link> para copiar o deck dele.
        </p>
      ) : (
        <fieldset className="deck-options">
          <legend className="visually-hidden">Personagem vencido</legend>
          {props.listed.map((character) => {
            const recipe = stock.data?.find((item) => item.id === character.id);
            return (
              <OptionCard
                key={character.id}
                group="recipe-character"
                value={character.id}
                checked={character.id === props.picked?.id}
                onChoose={() => props.onPick(character.id)}
                title={character.name}
                status={recipe && recipeStatus(recipe)}
              >
                <span>{character.deck}</span>
                {recipe && (
                  <span>
                    {recipe.owned} de {recipe.cards} cartas
                  </span>
                )}
              </OptionCard>
            );
          })}
        </fieldset>
      )}
    </>
  );
}
