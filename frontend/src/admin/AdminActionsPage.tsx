import { LoadError } from "../LoadError.tsx";
import { useAdminActions } from "./api.ts";
import { KINDS } from "./format.ts";
import { AdminOnly } from "./AdminOnly.tsx";
import { AdminNav } from "./AdminNav.tsx";
import { ActionRows } from "./ActionRows.tsx";
import { Field } from "../Field.tsx";
import { MoreButton } from "../MoreButton.tsx";
import { useUrlFilters } from "./useUrlFilters.ts";

export function AdminActionsPage() {
  return (
    <AdminOnly title="Admin">
      <ActionHistory />
    </AdminOnly>
  );
}

function ActionHistory() {
  const { read, write } = useUrlFilters();
  const filters = {
    kind: read("tipo"),
    user_id: read("jogador"),
    from: read("de"),
    to: read("ate"),
  };
  const actions = useAdminActions(filters);
  const rows = actions.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <main className="page admin-page">
      <h1>Histórico do admin</h1>
      <AdminNav />
      <div className="admin-filters">
        <Field
          id="admin-kind"
          title="Tipo"
          options={KINDS}
          value={filters.kind}
          onChange={(value) => write("tipo", value)}
        />
        <Field
          id="admin-from"
          title="De"
          date
          value={filters.from}
          onChange={(value) => write("de", value)}
        />
        <Field
          id="admin-to"
          title="Até"
          date
          value={filters.to}
          onChange={(value) => write("ate", value)}
        />
        {filters.user_id && (
          <button type="button" className="secondary" onClick={() => write("jogador", "")}>
            Ver de todos os jogadores
          </button>
        )}
      </div>
      <LoadError what="o histórico" query={actions} />
      {actions.isSuccess && rows.length === 0 && <p>Nenhuma ação com estes filtros.</p>}
      <ActionRows actions={rows} />
      <MoreButton list={actions} />
    </main>
  );
}
