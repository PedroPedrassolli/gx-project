import { useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { ApiError } from "../api.ts";
import { useSession } from "../account/api.ts";
import {
  DECK_LIMIT,
  useDecks,
  createDeck,
  importDeckList,
  type CreatedDeck,
  type DeckSummary,
} from "./api.ts";
import { BuildDialog } from "./BuildDialog.tsx";
import { deckStatus, lastUsedDeck } from "./deck.ts";
import { DeckFan } from "./DeckFan.tsx";
import { LoadError } from "../LoadError.tsx";
import { PlainDialog } from "../PlainDialog.tsx";
import { RecipeDialog } from "../characters/RecipeDialog.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { queryKeys } from "../queryKeys.ts";
import { BusyButton } from "../BusyButton.tsx";
import { useEraName } from "../eras/useEras.ts";
import "./decks.css";

export function DecksPage() {
  const session = useSession();
  const user = session.data?.user;
  const decks = useDecks(Boolean(user));
  const navigate = useNavigate();
  const client = useQueryClient();
  const [kind, setKind] = useState("text");
  const [content, setContent] = useState("");
  const [copying, setCopying] = useState(false);
  const [importing, setImporting] = useState(false);
  const [building, setBuilding] = useState(false);

  const open = ({ data, meta }: CreatedDeck) => {
    client.invalidateQueries({ queryKey: queryKeys.decks });
    navigate(`/decks/${data.id}`, { state: { warnings: meta?.warnings ?? [] } });
  };
  const create = useMutation({
    mutationFn: createDeck,
    onSuccess: open,
  });
  const importDeck = useMutation({
    mutationFn: () => importDeckList(kind, content),
    onSuccess: open,
  });
  const failure = create.error ?? importDeck.error;

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setKind(file.name.toLowerCase().endsWith(".ydk") ? "ydk" : "text");
    setContent(await file.text());
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    importDeck.mutate();
  }

  if (session.isSuccess && !user) {
    return <SignInFirst title="Decks" reason="para montar seus decks" />;
  }
  const atLimit = (decks.data?.length ?? 0) >= DECK_LIMIT;

  if (user && decks.isPending) {
    return (
      <main className="page decks-page">
        <h1>Decks</h1>
        <p role="status">Carregando os decks…</p>
      </main>
    );
  }

  const lastUsed = lastUsedDeck(decks.data ?? []);
  const limitProps = {
    disabled: atLimit,
    "aria-describedby": atLimit ? "deck-limit" : undefined,
  };

  return (
    <main className="page decks-page">
      <header className="decks-head">
        <div>
          <h1>Decks</h1>
          <p className="lead">Você escolhe qual deck usar a cada duelo.</p>
        </div>
        <p className="decks-head-actions">
          <button
            type="button"
            className="secondary"
            onClick={() => setBuilding(true)}
            {...limitProps}
          >
            Montar deck automático
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => setImporting(true)}
            {...limitProps}
          >
            Importar deck
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => setCopying(true)}
            {...limitProps}
          >
            Copiar deck de personagem
          </button>
          <BusyButton
            type="button"
            className="cta"
            busy={create.isPending}
            onClick={() => create.mutate()}
            {...limitProps}
          >
            Criar deck novo
          </BusyButton>
        </p>
      </header>
      {failure && (
        <p role="alert" className="form-error">
          {failure instanceof ApiError ? failure.message : "Sem conexão. Tente de novo."}
        </p>
      )}
      {atLimit && (
        <p id="deck-limit" className="hint">
          Você chegou ao limite de {DECK_LIMIT} decks: apague um para criar ou importar outro.
        </p>
      )}
      <LoadError what="os seus decks" query={decks} />
      {decks.data && (
        <ul className="deck-tiles" aria-label="Seus decks">
          {decks.data.map((deck) => (
            <DeckTile key={deck.id} deck={deck} lastUsed={deck.id === lastUsed} />
          ))}
          {!atLimit && (
            <li className="deck-tile new">
              <BusyButton
                type="button"
                className="deck-new"
                busy={create.isPending}
                onClick={() => create.mutate()}
              >
                <span className="deck-new-plus" aria-hidden="true">
                  +
                </span>
                Novo deck
              </BusyButton>
            </li>
          )}
        </ul>
      )}

      {building && <BuildDialog onCreated={open} onClose={() => setBuilding(false)} />}
      {copying && <RecipeDialog onClose={() => setCopying(false)} />}

      <PlainDialog
        id="import-title"
        title="Importar deck"
        open={importing}
        onClose={() => setImporting(false)}
      >
        <form className="form" onSubmit={submit}>
          <div className="form-field">
            <label htmlFor="deck-file">Arquivo .ydk ou de texto</label>
            <input id="deck-file" type="file" accept=".ydk,.txt,text/plain" onChange={readFile} />
          </div>
          <div className="form-field">
            <label htmlFor="deck-kind">Formato</label>
            <select id="deck-kind" value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="text">Texto (3 Mago Negro)</option>
              <option value="ydk">.ydk (YGOPro e EDOPro)</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="deck-content">Lista do deck</label>
            <textarea
              id="deck-content"
              rows={8}
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
          </div>
          {importDeck.error && (
            <p role="alert" className="form-error">
              {importDeck.error instanceof ApiError
                ? importDeck.error.message
                : "Sem conexão. Tente de novo."}
            </p>
          )}
          <BusyButton
            type="submit"
            className="cta"
            busy={importDeck.isPending}
            disabled={content.trim() === ""}
          >
            Importar
          </BusyButton>
        </form>
      </PlainDialog>
    </main>
  );
}

function DeckTile({ deck, lastUsed }: { deck: DeckSummary; lastUsed: boolean }) {
  const eraName = useEraName();
  const status = deckStatus(deck);
  return (
    <li className={lastUsed ? "deck-tile last-used" : "deck-tile"}>
      <DeckFan cover={deck.cover ?? []} />
      {lastUsed && <span className="deck-last-used">Último usado</span>}
      <h2 className="deck-tile-name">{deck.name}</h2>
      <p className="deck-tile-status">
        <span className={status.ok ? "deck-ok" : "deck-short"}>
          {status.ok ? `✓ ${status.label}` : status.label}
        </span>{" "}
        · {status.sizes}
        {deck.era && ` · ${eraName(deck.era)}`}
      </p>
      <p className="deck-tile-actions">
        <Link className="cta secondary" to={`/decks/${deck.id}`} aria-label={`Editar ${deck.name}`}>
          Editar
        </Link>
        <a
          className="cta secondary"
          href={`/api/decks/${deck.id}/export.ydk`}
          download
          aria-label={`Exportar ${deck.name} (.ydk)`}
        >
          Exportar
        </a>
      </p>
    </li>
  );
}
