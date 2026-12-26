import { useId, useRef, type ReactNode } from "react";
import type { Filters } from "./cards.ts";
import type { Pack } from "./api.ts";
import {
  ATTRIBUTES,
  BANLIST,
  CARD_TYPES,
  MONSTER_TYPES,
  NEW_MONSTER_TYPES,
  NEW_RACES,
  RACES,
} from "./labels.ts";
import { EraTabs } from "../eras/EraTabs.tsx";
import { Choices } from "./Choices.tsx";
import { Field } from "./Field.tsx";
import { PackField } from "./PackField.tsx";
import { count } from "../format.ts";

const numbers = (from: number, to: number) =>
  Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, String(from + i)]));

type TextFilter = Exclude<keyof Filters, "sort" | "order" | "era">;
type FilterField = [TextFilter, string, Record<string, string>?, string?];
const MORE_FILTERS: FilterField[] = [
  ["attribute", "Atributo", ATTRIBUTES],
  ["race", "Tipo de monstro", RACES],
  ["monsterType", "Categoria", MONSTER_TYPES, "Todas"],
  ["level", "Nível", numbers(1, 12)],
  ["atkMin", "ATK mínimo"],
  ["atkMax", "ATK máximo"],
  ["defMin", "DEF mínima"],
  ["defMax", "DEF máxima"],
  ["banlist", "Banlist", BANLIST, "Todas"],
];
const ERA_FILTERS: Partial<Record<TextFilter, FilterField[]>> = {
  race: [["race", "Tipo de monstro", { ...RACES, ...NEW_RACES }]],
  monsterType: [["monsterType", "Categoria", { ...MONSTER_TYPES, ...NEW_MONSTER_TYPES }, "Todas"]],
  level: [
    ["level", "Nível ou Classe", numbers(0, 13)],
    ["scale", "Escala de Pêndulo", numbers(0, 13), "Todas"],
  ],
};
const ALL_FILTERS = MORE_FILTERS.flatMap((field) => ERA_FILTERS[field[0]] ?? [field]);
const SORTS: Record<string, string> = {
  "name-asc": "Nome (A a Z)",
  "name-desc": "Nome (Z a A)",
  "atk-desc": "Maior ATK",
  "atk-asc": "Menor ATK",
  "def-desc": "Maior DEF",
  "def-asc": "Menor DEF",
  "level-desc": "Maior nível",
  "level-asc": "Menor nível",
  "type-asc": "Tipo de carta",
};
const ERA_SORTS = {
  ...SORTS,
  "level-desc": "Maior nível ou Classe",
  "level-asc": "Menor nível ou Classe",
};

type Props = {
  title: string;
  eras?: boolean;
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
  pack: string;
  onPack: (pack: string) => void;
  packs: Pack[];
  onReset: () => void;
  canReset: boolean;
  results?: number;
  children?: ReactNode;
};

function moreCount(filters: Filters, pack: string) {
  return ALL_FILTERS.filter(([key]) => filters[key] !== "").length + (pack === "" ? 0 : 1);
}

export function CatalogFilters(props: Props) {
  const { filters, onChange } = props;
  const sheet = useRef<HTMLDialogElement>(null);
  const sheetTitle = useId();
  const active = moreCount(filters, props.pack);
  return (
    <form
      className="filters"
      role="search"
      aria-label={props.title}
      onSubmit={(event) => event.preventDefault()}
    >
      {props.eras && props.pack === "" && (
        <EraTabs value={filters.era} onChange={(era) => onChange({ era })} />
      )}
      <div className="filter-bar">
        <div className="search-field">
          <label htmlFor="q" className="visually-hidden">
            Nome
          </label>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="q"
            type="search"
            placeholder="Buscar pelo nome"
            enterKeyHint="search"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={filters.q}
            onChange={(event) => onChange({ q: event.target.value })}
          />
        </div>
        <button
          type="button"
          className="filter-button"
          aria-haspopup="dialog"
          onClick={() => sheet.current?.showModal()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 5h18l-7 8v6l-4 2v-8z" />
          </svg>
          Filtros
          {active > 0 && <span className="filter-count">{active}</span>}
        </button>
      </div>
      <div className="filter-chips">
        <Choices
          name="card-type"
          title="Tipo de carta"
          value={filters.cardType}
          options={{ "": "Todas", ...CARD_TYPES }}
          onChange={(value) => onChange({ cardType: value })}
        />
        <button
          type="button"
          className="reset link-button"
          disabled={!props.canReset}
          onClick={props.onReset}
        >
          Limpar filtros
        </button>
      </div>
      <dialog ref={sheet} className="filter-sheet" closedby="any" aria-labelledby={sheetTitle}>
        <h2 id={sheetTitle}>Filtros</h2>
        <div className="more-fields">
          {(props.eras ? ALL_FILTERS : MORE_FILTERS).map(([key, title, options, all]) => (
            <Field
              key={key}
              id={key}
              title={title}
              options={options}
              all={all}
              value={filters[key]}
              onChange={(value) => onChange({ [key]: value })}
            />
          ))}
          <PackField
            packs={props.packs}
            value={props.pack}
            onChange={(pack) => {
              props.onPack(pack);
              if (pack !== "") onChange({ era: "" });
            }}
          />
          <Field
            id="sort"
            title="Ordenar por"
            value={`${filters.sort}-${filters.order}`}
            options={props.eras ? ERA_SORTS : SORTS}
            all=""
            onChange={(value) => {
              const [sort, order] = value.split("-") as [Filters["sort"], Filters["order"]];
              onChange({ sort, order });
            }}
          />
          {props.children}
        </div>
        <p className="actions">
          <button type="button" className="cta" onClick={() => sheet.current?.close()}>
            {props.results === undefined
              ? "Ver as cartas"
              : `Ver ${count(props.results, "carta", "cartas")}`}
          </button>
        </p>
      </dialog>
    </form>
  );
}
