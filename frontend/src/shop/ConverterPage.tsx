import { useState } from "react";
import { Link } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../account/api.ts";
import { displayName, plain } from "../catalog/cards.ts";
import { CardTile } from "../catalog/CardTile.tsx";
import { useCatalog } from "../catalog/api.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { useNewEras } from "../brand.ts";
import { EraTabs } from "../eras/EraTabs.tsx";
import { JOINED_ERAS, type EraId } from "../eras/eras.ts";
import { LoadError } from "../LoadError.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { convertCards, useConverter, useConverterGroup, useRetryKey } from "./api.ts";
import { FeaturedCard } from "./Featured.tsx";
import { queryKeys } from "../queryKeys.ts";
import { keepWithin, mostSpareFirst, pickSpares, spareAfterKeeping } from "./converterPick.ts";
import { BusyButton } from "../BusyButton.tsx";
import "./shop.css";

const KINDS = [
  ["", "Todos os tipos"],
  ["Monster", "Monstros"],
  ["Spell", "Magias"],
  ["Trap", "Armadilhas"],
] as const;

export function ConverterPage() {
  const session = useSession();
  const user = session.data?.user;
  const converter = useConverter(Boolean(user));
  const catalog = useCatalog({ prefetchDetails: false });
  const [language] = useCardLanguage();
  const client = useQueryClient();
  const [chosen, setChosen] = useState<Record<number, number>>({});
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [keep, setKeep] = useState(1);
  const [byName, setByName] = useState(false);
  const [amount, setAmount] = useState("");
  const [pickNote, setPickNote] = useState("");
  const newEras = useNewEras();
  const [era, setEra] = useState<EraId>("gx");
  const conversionKey = useRetryKey();
  const convert = useMutation({
    mutationFn: (cards: Record<number, number>) =>
      convertCards(cards, era, conversionKey.take(JSON.stringify([era, cards]))),
    onError: (error) => conversionKey.keepOnlyIfOffline(error),
    onSuccess: () => {
      conversionKey.done();
      setChosen({});
      setPickNote("");
      for (const key of [queryKeys.converter, queryKeys.collection]) {
        client.invalidateQueries({ queryKey: key });
      }
    },
  });

  if (session.isSuccess && !user) {
    return <SignInFirst title="Conversor de cartas" reason="para trocar cartas repetidas" />;
  }

  const data = converter.data;
  const min = data?.min ?? 10;
  const max = data?.max ?? 99;
  const all = (data?.cards ?? []).flatMap((row) => {
    const card = catalog.data?.byId.get(row.card_id);
    const spare = spareAfterKeeping(row, keep);
    return card && spare > 0
      ? [{ id: card.id, card, name: displayName(card, language), spare }]
      : [];
  });
  const selection = keepWithin(chosen, new Map(all.map((row) => [row.id, row.spare])));
  const total = Object.values(selection).reduce((sum, quantity) => sum + quantity, 0);
  const ready = data !== undefined && total >= min && total <= max;
  const room = max - total;
  const query = plain(search.trim());
  const rows = all
    .filter(
      (row) =>
        (kind === "" || row.card.card_type === kind) &&
        plain(`${row.card.name} ${row.card.name_pt ?? ""}`).includes(query),
    )
    .sort(byName ? (a, b) => a.name.localeCompare(b.name) : mostSpareFirst);
  const choose = (id: number, quantity: number) => setChosen({ ...selection, [id]: quantity });
  const pick = () => {
    const wanted = Math.min(Math.max(Number(amount) || min, min), max);
    const picked = pickSpares(rows, wanted);
    const got = Object.values(picked).reduce((sum, quantity) => sum + quantity, 0);
    setChosen(picked);
    setAmount(String(wanted));
    setPickNote(got < wanted ? `Só há ${got} repetidas com esses filtros.` : "");
  };

  if (convert.data) {
    const card = catalog.data?.byId.get(convert.data.card_id);
    return (
      <main className="page converter-page">
        <h1>Conversor de cartas</h1>
        <section className="converted" aria-labelledby="converted-title">
          <h2 id="converted-title">Você trocou {convert.data.amount} cartas por:</h2>
          <FeaturedCard
            card={card}
            name={card ? displayName(card, language) : "Carta"}
            isNew={convert.data.new}
          />
          <p className="actions">
            <button type="button" className="cta" onClick={() => convert.reset()}>
              Converter de novo
            </button>
            <Link to="/loja">Voltar para a loja</Link>
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="page converter-page">
      <h1>Conversor de cartas</h1>
      <p className="converter-intro">
        Troque de {min} a {max} cartas repetidas por 1 carta. A quantidade escolhe o grupo de cartas
        que pode sair. Você sempre fica com as cópias que escolher guardar e com as que os seus
        decks usam.
      </p>
      <LoadError what="as suas repetidas" query={converter} />
      <LoadError what="as cartas" query={catalog} />
      {user && converter.isPending && <p role="status">Carregando as suas repetidas…</p>}
      {data && (data.cards.length === 0 || (all.length === 0 && keep === 1)) && catalog.data && (
        <p className="notice">
          Você ainda não tem cartas repetidas para trocar. <Link to="/loja">Abra pacotes</Link>.
        </p>
      )}
      {data && data.cards.length > 0 && catalog.data && (
        <>
          <div className="converter-summary">
            <p role="status">
              {total === 0
                ? "Nenhuma carta escolhida."
                : `${total} ${total === 1 ? "carta escolhida" : "cartas escolhidas"}.`}
              {total > 0 && total < min && ` Faltam ${min - total}.`}
              {total >= max && ` Chegou ao máximo de ${max}.`}
            </p>
            <p className="actions">
              <BusyButton
                type="button"
                className="cta"
                busy={convert.isPending}
                disabled={!ready}
                onClick={() => convert.mutate(selection)}
              >
                {ready ? `Converter ${total} cartas` : "Converter"}
              </BusyButton>
              <button
                type="button"
                disabled={total === 0}
                onClick={() => {
                  setChosen({});
                  setPickNote("");
                }}
              >
                Limpar
              </button>
            </p>
          </div>
          {newEras && (
            <div className="converter-era">
              <p className="hint">Época da carta que sai</p>
              <EraTabs
                value={era}
                onChange={(id) => setEra(id || "gx")}
                label="Época da carta que sai"
                all={false}
                eras={JOINED_ERAS}
              />
            </div>
          )}
          {ready && <Group amount={total} era={era} language={language} />}
          {convert.error && (
            <p role="alert" className="form-error">
              {convert.error.message}
            </p>
          )}
          <div className="converter-tools">
            <label>
              Buscar
              <input
                type="search"
                value={search}
                placeholder="Nome da carta"
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label>
              Tipo
              <select value={kind} onChange={(event) => setKind(event.target.value)}>
                {KINDS.map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Guardar
              <select value={keep} onChange={(event) => setKeep(Number(event.target.value))}>
                {[1, 2, 3].map((copies) => (
                  <option key={copies} value={copies}>
                    {copies} {copies === 1 ? "cópia" : "cópias"} de cada
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ordem
              <select
                value={byName ? "name" : "spare"}
                onChange={(event) => setByName(event.target.value === "name")}
              >
                <option value="spare">Mais repetidas</option>
                <option value="name">Nome</option>
              </select>
            </label>
            <form
              className="converter-pick"
              onSubmit={(event) => {
                event.preventDefault();
                pick();
              }}
            >
              <label>
                Escolher sozinho
                <input
                  type="number"
                  inputMode="numeric"
                  min={min}
                  max={max}
                  value={amount}
                  placeholder={String(min)}
                  onChange={(event) => setAmount(event.target.value)}
                />
              </label>
              <button type="submit" disabled={rows.length === 0}>
                Escolher
              </button>
            </form>
          </div>
          {pickNote && (
            <p role="status" className="hint">
              {pickNote}
            </p>
          )}
          {rows.length === 0 && <p className="notice">Nenhuma repetida com esses filtros.</p>}
          <ul className="card-grid converter-cards">
            {rows.map(({ card, name, spare }) => {
              const count = selection[card.id] ?? 0;
              const full = count >= spare || room <= 0;
              return (
                <li key={card.id} className={count > 0 ? "chosen" : undefined}>
                  <CardTile
                    card={card}
                    language={language}
                    selected={count > 0}
                    onSelect={() => {
                      if (!full) choose(card.id, count + 1);
                    }}
                  >
                    <span className="badge">
                      {spare} {spare === 1 ? "repetida" : "repetidas"}
                    </span>
                    <span className="visually-hidden">, escolher mais uma</span>
                  </CardTile>
                  <span className="converter-count" role="group" aria-label={`Cópias de ${name}`}>
                    <button
                      type="button"
                      aria-label={`Uma a menos de ${name}`}
                      disabled={count === 0}
                      onClick={() => choose(card.id, count - 1)}
                    >
                      −
                    </button>
                    <output aria-live="off">{count}</output>
                    <button
                      type="button"
                      aria-label={`Uma a mais de ${name}`}
                      disabled={full}
                      onClick={() => choose(card.id, count + 1)}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      className="converter-all"
                      aria-label={`Todas as ${spare} repetidas de ${name}`}
                      disabled={full}
                      onClick={() => choose(card.id, Math.min(spare, count + room))}
                    >
                      Todas
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}

function Group(props: { amount: number; era: EraId; language: "pt" | "en" }) {
  const { amount, era, language } = props;
  const [open, setOpen] = useState(false);
  const group = useConverterGroup(amount, era, open);
  const catalog = useCatalog({ prefetchDetails: false });
  const names = (group.data ?? [])
    .map((id) => catalog.data?.byId.get(id))
    .filter((card) => card !== undefined)
    .map((card) => displayName(card, language))
    .sort((a, b) => a.localeCompare(b));
  return (
    <details className="converter-group" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Ver as cartas que podem sair com {amount}</summary>
      {group.isPending && open && <p role="status">Carregando…</p>}
      {names.length > 0 && (
        <ul>
          {names.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      )}
    </details>
  );
}
