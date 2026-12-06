import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { displayName } from "../catalog/cards.ts";
import { useCatalog } from "../catalog/data.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { createRecipe, type Character } from "./api.ts";
import { queryKeys } from "../queryKeys.ts";

// A receita (GXP-154), como no Link Evolution: o deck do personagem vencido vira um deck seu,
// com as cartas que você tem. Depois de criar, o modal diz o que falta e em que pacote sai.
export function RecipeDialog(props: { character: Character; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const client = useQueryClient();
  const catalog = useCatalog();
  const [language] = useCardLanguage();
  const create = useMutation({
    mutationFn: () => createRecipe(props.character.id),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.decks }),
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
