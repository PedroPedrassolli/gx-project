import { Choices } from "../catalog/Choices.tsx";
import { EraTabs } from "../eras/EraTabs.tsx";
import { PackSearch } from "./PackSearch.tsx";
import { PACK_SORTS, PACK_STATUSES, type PackFilters } from "./filters.ts";

type Props = {
  filters: PackFilters;
  onChange: (change: Partial<PackFilters>) => void;
  onReset: () => void;
  status: string;
};

export function ShopFilters({ filters, onChange, onReset, status }: Props) {
  const active = Object.values(filters).some(Boolean);
  return (
    <form
      className="filters shop-filters"
      role="search"
      aria-label="Filtrar pacotes"
      onSubmit={(event) => event.preventDefault()}
    >
      <EraTabs value={filters.era} onChange={(era) => onChange({ era })} />
      <PackSearch
        label="Buscar pacote ou carta"
        placeholder="Pacote ou carta"
        q={filters.q}
        sort={filters.sort}
        sorts={PACK_SORTS}
        onChange={onChange}
      />
      <div className="filter-chips">
        <div className="shop-chips">
          <Choices
            name="pack-status"
            title="Situação"
            value={filters.status}
            options={PACK_STATUSES}
            onChange={(value) => onChange({ status: value as PackFilters["status"] })}
          />
          <label className="choice">
            <input
              type="checkbox"
              checked={filters.missing}
              onChange={(event) => onChange({ missing: event.target.checked })}
            />
            Com cartas que faltam
          </label>
        </div>
        <button type="button" className="reset link-button" disabled={!active} onClick={onReset}>
          Limpar filtros
        </button>
      </div>
      <p className="hint" role="status">
        {status}
      </p>
    </form>
  );
}
