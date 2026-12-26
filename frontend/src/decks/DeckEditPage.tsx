import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Link,
  useBeforeUnload,
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
} from "react-router";
import { ApiError } from "../api.ts";
import { useSession } from "../account/api.ts";
import { LoadError } from "../LoadError.tsx";
import { PageNotice } from "../PageNotice.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { displayName, type Language } from "../catalog/cards.ts";
import { type CardSummary, type Pack, useCatalog } from "../catalog/api.ts";
import { CardPanel } from "../catalog/CardPanel.tsx";
import { useCardLanguage } from "../catalog/language.ts";
import { useCollection } from "../collection/api.ts";
import { useDeck, type Deck, completeDeck, saveDeck, deleteDeck } from "./api.ts";
import { BuildNotes } from "./BuildNotes.tsx";
import { buildNotes } from "./buildNotes.ts";
import { Chest } from "./Chest.tsx";
import { SleevePicker } from "./SleevePicker.tsx";
import { sleeveLook, type Sleeve } from "../sleeve.ts";
import { DeckCardPanel } from "./DeckCardPanel.tsx";
import { DeckSection } from "./DeckSection.tsx";
import { TestHand } from "./TestHand.tsx";
import { TypeCounts } from "./TypeCounts.tsx";
import { allowDrop, droppedCard } from "./drag.ts";
import {
  HAND_SIZE,
  SECTIONS,
  deckErrors,
  editDeck,
  goesToExtra,
  sectionCount,
  typeCounts,
  levelCounts,
  type DeckEdit,
  type DeckRow,
} from "./deck.ts";
import { newestEra } from "../eras/eras.ts";
import { useEraName } from "../eras/useEras.ts";
import "./decks.css";
import { PlainDialog } from "../PlainDialog.tsx";
import { queryKeys } from "../queryKeys.ts";
import { BusyButton } from "../BusyButton.tsx";

export function DeckEditPage() {
  const id = Number(useParams().id);
  const session = useSession();
  const user = session.data?.user;
  const deck = useDeck(id);
  const catalog = useCatalog();
  const collection = useCollection(Boolean(user));
  const [language, setLanguage] = useCardLanguage();

  if (session.isSuccess && !user) {
    return <SignInFirst title="Editar deck" reason="para montar seus decks" />;
  }
  if (deck.error instanceof ApiError && deck.error.status === 404) {
    return (
      <PageNotice title="Deck não encontrado">
        <p>
          <Link to="/decks">Voltar para os decks</Link>
        </p>
      </PageNotice>
    );
  }
  if (!deck.data || !catalog.data || !collection.data) {
    const failed = deck.isError || catalog.isError || collection.isError;
    return (
      <PageNotice title="Editar deck">
        <LoadError what="o deck" query={deck} />
        <LoadError what="as cartas" query={catalog} />
        <LoadError what="a sua coleção" query={collection} />
        {!failed && <p role="status">Carregando o deck…</p>}
      </PageNotice>
    );
  }

  const cards = catalog.data.byId;
  const owned = new Map(collection.data.data.map((row) => [row.card_id, row.quantity]));
  return (
    <Editor
      key={deck.data.id}
      deck={deck.data}
      cards={cards}
      packs={catalog.data.packs}
      eras={catalog.data.eras}
      owned={owned}
      language={language}
      onLanguage={setLanguage}
    />
  );
}

type EditorProps = {
  deck: Deck;
  cards: Map<number, CardSummary>;
  packs: Pack[];
  eras: boolean;
  owned: Map<number, number>;
  language: Language;
  onLanguage: (language: Language) => void;
};

function Editor({ deck, cards, packs, eras, owned, language, onLanguage }: EditorProps) {
  const eraName = useEraName();
  const [rows, setRows] = useState<DeckRow[]>(deck.cards);
  const [selected, setSelected] = useState(0);
  const [tab, setTab] = useState<"deck" | "chest">("deck");
  const packNames = new Map(packs.map((item) => [item.id, item.name]));
  const cardList = [...cards.values()];
  const [name, setName] = useState(deck.name);
  const [sleeve, setSleeve] = useState<Sleeve>({
    sleeve: deck.sleeve,
    sleeve_image: deck.sleeve_image,
  });
  const [picking, setPicking] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [testing, setTesting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [reading, setReading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const warnings: string[] =
    (useLocation().state as { warnings?: string[] } | null)?.warnings ?? [];
  const client = useQueryClient();
  const navigate = useNavigate();
  const errors = deckErrors(rows, cards, owned, language);
  const unsaved =
    name !== deck.name ||
    (sleeve.sleeve ?? "original") !== (deck.sleeve ?? "original") ||
    JSON.stringify(rows) !== JSON.stringify(deck.cards);
  const [undo, setUndo] = useState<{ rows: DeckRow[]; cardId?: number } | null>(null);
  const leaving = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unsaved && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useBeforeUnload((event) => {
    if (unsaved && !leaving.current) event.preventDefault();
  });

  const save = useMutation({
    mutationFn: () => saveDeck(deck.id, name, rows, sleeve.sleeve ?? "original"),
    onSuccess: ({ data }) => {
      setUndo(null);
      client.setQueryData(queryKeys.deck(deck.id), data);
      client.invalidateQueries({ queryKey: queryKeys.decks });
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteDeck(deck.id),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.decks });
      leaving.current = true;
      navigate("/decks");
    },
  });
  const complete = useMutation({
    mutationFn: () => completeDeck(rows),
    onSuccess: ({ cards: completed }) => {
      setUndo({ rows });
      setRows(completed);
      setSelected(0);
    },
  });
  const edit = (change: DeckEdit) => {
    complete.reset();
    setUndo(change.type === "remove" ? { rows, cardId: change.cardId } : null);
    setRows((old) => editDeck(old, change));
  };
  const undoneCard = undo?.cardId ? cards.get(undo.cardId) : undefined;
  const undoneName = undoneCard ? displayName(undoneCard, language) : "";
  const undoLabel = undoneCard
    ? `Desfazer: voltar ${undoneName} para o deck`
    : "Desfazer: tirar as cartas que o jogo pôs";
  const drop = (cardId: number) => {
    const card = cards.get(cardId);
    if (card) edit({ type: "add", cardId, section: goesToExtra(card) ? "extra" : "main" });
  };
  const selectedCard = cards.get(selected);
  const mainCount = sectionCount(rows, "main");
  const era = eraName(newestEra(rows.map((row) => cards.get(row.card_id))));
  const extraCount = sectionCount(rows, "extra");
  const finishRename = () => {
    if (name.trim() === "") setName(deck.name);
    setRenaming(false);
  };

  return (
    <main className="page deck-page">
      <header className="deck-head">
        <div className="deck-title">
          {renaming ? (
            <form
              className="deck-rename"
              onSubmit={(event) => {
                event.preventDefault();
                finishRename();
              }}
            >
              <label htmlFor="deck-name" className="visually-hidden">
                Nome do deck
              </label>
              <input
                id="deck-name"
                type="text"
                maxLength={40}
                value={name}
                autoFocus
                onChange={(event) => setName(event.target.value)}
                onBlur={finishRename}
              />
            </form>
          ) : (
            <>
              <h1>{name}</h1>
              <button
                type="button"
                className="deck-rename-button"
                aria-label="Renomear o deck"
                onClick={() => setRenaming(true)}
              >
                <span aria-hidden="true">✎</span>
              </button>
            </>
          )}
          <p className={errors.length === 0 ? "deck-status ok" : "deck-status bad"}>
            {errors.length === 0
              ? `Válido · ${mainCount} no Main`
              : `${errors.length} ${errors.length === 1 ? "problema" : "problemas"}`}
            {era && ` · ${era}`}
          </p>
        </div>
        <div className="deck-tools">
          <BusyButton
            type="button"
            className="secondary"
            busy={complete.isPending}
            disabled={rows.length === 0 || mainCount >= SECTIONS.main.min}
            aria-describedby={rows.length === 0 ? "complete-reason" : undefined}
            onClick={() => complete.mutate()}
          >
            Completar sozinho
          </BusyButton>
          <button
            type="button"
            className="secondary"
            disabled={mainCount < HAND_SIZE}
            aria-describedby={mainCount < HAND_SIZE ? "test-hand-reason" : undefined}
            onClick={() => setTesting(true)}
          >
            Testar mão
          </button>
          <button
            type="button"
            className="secondary sleeve-button"
            onClick={() => setPicking(true)}
          >
            <span
              className={`sleeve-preview ${sleeveLook(sleeve).className}`}
              style={sleeveLook(sleeve).style}
            />
            Verso
          </button>
          <button type="button" className="secondary" onClick={() => setExporting(true)}>
            Exportar
          </button>
          <BusyButton
            type="button"
            className="danger"
            busy={remove.isPending}
            onClick={() => (confirmDelete ? remove.mutate() : setConfirmDelete(true))}
          >
            {confirmDelete ? "Confirmar: apagar o deck" : "Apagar deck"}
          </BusyButton>
          <BusyButton
            type="button"
            className="cta"
            busy={save.isPending}
            disabled={!unsaved}
            onClick={() => save.mutate()}
          >
            {save.isPending ? "Salvando…" : unsaved ? "Salvar" : "Salvo"}
          </BusyButton>
          {undo && (
            <button
              type="button"
              className="secondary undo"
              aria-label={undoLabel}
              onClick={() => {
                setRows(undo.rows);
                setUndo(null);
                complete.reset();
              }}
            >
              Desfazer
            </button>
          )}
          <span role="status" className="visually-hidden">
            {undo
              ? undoneCard
                ? `Saiu uma cópia de ${undoneName}.`
                : `O jogo completou o deck: ${mainCount} no Main e ${extraCount} no Extra.`
              : save.isSuccess && !unsaved
                ? "Deck salvo."
                : ""}
          </span>
        </div>
        <TypeCounts counts={typeCounts(rows, cards, "main")} extra={extraCount} />
        <LevelCounts tiers={levelCounts(rows, cards)} />
        {rows.length === 0 && (
          <span id="complete-reason" className="visually-hidden">
            Para o jogo completar o deck, ponha pelo menos uma carta.
          </span>
        )}
        {mainCount < HAND_SIZE && (
          <span id="test-hand-reason" className="visually-hidden">
            Para testar a mão, ponha pelo menos {HAND_SIZE} cartas no Main Deck.
          </span>
        )}
      </header>
      {errors.length > 0 && (
        <ul className="deck-errors" aria-label="Problemas do deck" aria-live="polite">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      {complete.data && (
        <BuildNotes
          notes={buildNotes(complete.data, cards, language, "as que você já tinha posto")}
        />
      )}
      {complete.error && (
        <p role="alert" className="form-error deck-error">
          {complete.error instanceof ApiError
            ? complete.error.message
            : "Sem conexão. Tente de novo."}
        </p>
      )}
      {save.error && (
        <p role="alert" className="form-error deck-error">
          {save.error instanceof ApiError ? save.error.message : "Sem conexão. Tente de novo."}
        </p>
      )}
      {warnings.length > 0 && (
        <section aria-labelledby="warnings-title" className="warnings">
          <h2 id="warnings-title">Ficou de fora da importação</h2>
          <ul>
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>
      )}

      <PlainDialog
        id="test-hand-title"
        title="Testar mão"
        open={testing}
        onClose={() => setTesting(false)}
      >
        <TestHand rows={rows} cards={cards} language={language} />
      </PlainDialog>

      <PlainDialog
        id="export-title"
        title="Exportar o deck"
        open={exporting}
        onClose={() => setExporting(false)}
      >
        {unsaved ? (
          <p>Salve o deck antes de exportar: o arquivo sai do deck salvo.</p>
        ) : (
          <p className="actions">
            <a className="cta secondary" href={`/api/decks/${deck.id}/export.ydk`} download>
              Exportar .ydk
            </a>
            <a className="cta secondary" href={`/api/decks/${deck.id}/export.txt`} download>
              Exportar texto
            </a>
          </p>
        )}
      </PlainDialog>

      <PlainDialog
        id="sleeve-title"
        title="Verso do deck"
        open={picking}
        onClose={() => setPicking(false)}
      >
        <SleevePicker value={sleeve} onChange={setSleeve} />
      </PlainDialog>

      <PlainDialog
        id="leave-deck-title"
        title="Sair sem salvar?"
        open={blocker.state === "blocked"}
        onClose={() => blocker.reset?.()}
      >
        <p>As mudanças deste deck ainda não foram salvas. Se sair agora, elas se perdem.</p>
        <p className="actions">
          <button type="button" className="cta" onClick={() => blocker.reset?.()}>
            Continuar editando
          </button>
          <button type="button" className="danger" onClick={() => blocker.proceed?.()}>
            Sair sem salvar
          </button>
        </p>
      </PlainDialog>

      <div className="segmented deck-tabs" role="group" aria-label="Deck ou baú">
        <button type="button" aria-pressed={tab === "deck"} onClick={() => setTab("deck")}>
          Deck <span className="count">{mainCount}</span>
        </button>
        <button type="button" aria-pressed={tab === "chest"} onClick={() => setTab("chest")}>
          Baú
        </button>
      </div>

      <div className="deck-layout" data-tab={tab}>
        <section
          aria-label="Deck"
          className="deck-panel"
          onDragOver={(event) => allowDrop(event, "deck")}
          onDrop={(event) => {
            const cardId = droppedCard(event);
            if (cardId) drop(cardId);
          }}
        >
          <h2 id="deck-title" className="panel-title">
            Main Deck <span className="count">{mainCount}</span> · Extra Deck{" "}
            <span className="count">{extraCount}</span>
          </h2>
          {(["main", "extra"] as const).map((section) => (
            <DeckSection
              key={section}
              section={section}
              rows={rows}
              cards={cards}
              language={language}
              selected={selected}
              onSelect={setSelected}
              editable
            />
          ))}
        </section>

        <div className="deck-side">
          <Chest
            cards={cardList}
            packs={packs}
            eras={eras}
            owned={owned}
            rows={rows}
            language={language}
            selected={selected}
            onSelect={setSelected}
            onRemove={(cardId, from) => edit({ type: "remove", cardId, section: from })}
          />
          {selected > 0 && (
            <DeckCardPanel
              key={selected}
              cardId={selected}
              card={selectedCard}
              name={selectedCard ? displayName(selectedCard, language) : `Carta ${selected}`}
              rows={rows}
              owned={owned.get(selected) ?? 0}
              onEdit={edit}
              onRead={() => setReading(true)}
              onClose={() => setSelected(0)}
            />
          )}
        </div>
      </div>

      {reading && selected > 0 && (
        <CardPanel
          cardId={selected}
          language={language}
          onLanguage={onLanguage}
          packs={packNames}
          wide={false}
          onClose={() => setReading(false)}
        />
      )}
    </main>
  );
}

function LevelCounts({ tiers }: { tiers: ReturnType<typeof levelCounts> }) {
  if (tiers.length === 0) return null;
  return (
    <ul className="level-counts" aria-label="Monstros do Main por nível">
      {tiers.map((tier) => (
        <li key={tier.label}>
          {tier.label}: <strong>{tier.count}</strong>
        </li>
      ))}
    </ul>
  );
}
