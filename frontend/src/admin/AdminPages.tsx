import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, NavLink, useParams, useSearchParams } from "react-router";
import { useSession } from "../account/session.ts";
import { LoadError, PageNotice, SignInFirst } from "../PageNotice.tsx";
import { usePageTitle } from "../pageTitle.ts";
import { ActionDialog } from "./AdminDialogs.tsx";
import {
  adminUserKey,
  finishMatch,
  useAdminActions,
  useAdminUser,
  useAdminUsers,
  useNewReportCount,
  userAction,
  type AdminAction,
  type AdminUser,
  type AdminUserDetail,
} from "./api.ts";
import { day, moment } from "../dates.ts";
import { banText, change, KINDS, LEDGER } from "./format.ts";

const REASON = { name: "reason", label: "Motivo" };

export function AdminOnly(props: { title: string; children: ReactNode }) {
  const session = useSession();
  const user = session.data?.user;
  if (session.isSuccess && !user)
    return <SignInFirst title={props.title} reason="para usar o admin" />;
  if (!user) {
    return (
      <PageNotice title={props.title}>
        <p role="status">Carregando…</p>
      </PageNotice>
    );
  }
  if (user.role !== "admin") {
    return (
      <PageNotice title={props.title}>
        <p role="alert">Esta área é só para quem é admin.</p>
      </PageNotice>
    );
  }
  return props.children;
}

export function AdminNav() {
  const fresh = useNewReportCount().data;
  return (
    <nav className="admin-nav" aria-label="Admin">
      <NavLink to="/admin" end>
        Jogadores
      </NavLink>
      <NavLink to="/admin/reports">
        Reports{fresh ? ` (${fresh} ${fresh === 1 ? "novo" : "novos"})` : ""}
      </NavLink>
      <NavLink to="/admin/jogo">Jogo</NavLink>
      <NavLink to="/admin/historico">Histórico</NavLink>
    </nav>
  );
}

export function AdminUsersPage() {
  usePageTitle("Admin");
  return (
    <AdminOnly title="Admin">
      <UserSearch />
    </AdminOnly>
  );
}

function UserSearch() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const [text, setText] = useState(query);
  const users = useAdminUsers(query);

  return (
    <main className="page admin-page">
      <h1>Admin</h1>
      <AdminNav />
      <form
        role="search"
        className="admin-search"
        onSubmit={(event) => {
          event.preventDefault();
          setParams(text.trim() ? { q: text.trim() } : {});
        }}
      >
        <label htmlFor="admin-q">Buscar por apelido ou e-mail</label>
        <input
          id="admin-q"
          type="search"
          enterKeyHint="search"
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit">Buscar</button>
      </form>
      {users.isError && (
        <LoadError what="os jogadores" error={users.error} onRetry={() => void users.refetch()} />
      )}
      {users.data?.length === 0 && <p>Nenhum jogador encontrado.</p>}
      <ul className="admin-list">
        {users.data?.map((user) => (
          <li key={user.id}>
            <h2>
              <Link to={`/admin/jogadores/${user.id}`}>{user.nickname}</Link>
            </h2>
            <p className="hint">{user.email}</p>
            <UserChips user={user} />
          </li>
        ))}
      </ul>
    </main>
  );
}

function UserChips({ user }: { user: AdminUser }) {
  return (
    <ul className="room-chips" aria-label="Situação">
      {user.banned && <li className="admin-banned">{banText(user.banned.until)}</li>}
      {user.role === "admin" && <li>Admin</li>}
      <li>Nível {user.level}</li>
      <li>{user.dp.toLocaleString("pt-BR")} DP</li>
      <li>{user.email_verified ? "E-mail confirmado" : "E-mail não confirmado"}</li>
      <li>Cadastro em {day(user.created_at)}</li>
      <li>{user.last_login_at ? `Último login em ${day(user.last_login_at)}` : "Nunca entrou"}</li>
    </ul>
  );
}

export function AdminUserPage() {
  usePageTitle("Admin: jogador");
  return (
    <AdminOnly title="Admin">
      <UserDetail />
    </AdminOnly>
  );
}

type Open = "ban" | "unban" | "dp" | { match: number } | null;

function UserDetail() {
  const id = useParams().id ?? "";
  const detail = useAdminUser(id);
  const client = useQueryClient();
  const [open, setOpen] = useState<Open>(null);

  if (detail.isError) {
    return (
      <PageNotice title="Admin">
        <p role="alert">Não achamos este jogador.</p>
        <p>
          <Link to="/admin">Voltar para os jogadores</Link>
        </p>
      </PageNotice>
    );
  }
  if (!detail.data) {
    return (
      <PageNotice title="Admin">
        <p role="status">Carregando o jogador…</p>
      </PageNotice>
    );
  }

  const data = detail.data;
  const { user } = data;
  const update = (next: AdminUserDetail) => client.setQueryData(adminUserKey(id), next);
  const close = () => setOpen(null);

  return (
    <main className="page admin-page">
      <AdminNav />
      <h1>{user.nickname}</h1>
      <p className="hint">{user.email}</p>
      <UserChips user={user} />
      {user.banned && <p className="admin-ban">Motivo do banimento: {user.banned.reason}</p>}
      <p className="actions">
        {user.banned ? (
          <button type="button" onClick={() => setOpen("unban")}>
            Desbanir
          </button>
        ) : (
          user.role !== "admin" && (
            <button type="button" className="danger" onClick={() => setOpen("ban")}>
              Banir
            </button>
          )
        )}
        <button type="button" onClick={() => setOpen("dp")}>
          Ajustar DP
        </button>
        <Link to={`/admin/historico?jogador=${user.id}`}>Ver no histórico</Link>
      </p>

      <DetailSections data={data} onFinish={(match) => setOpen({ match })} />

      {open === "ban" && (
        <ActionDialog
          title={`Banir ${user.nickname}`}
          submit="Banir"
          danger
          fields={[
            REASON,
            {
              name: "until",
              label: "Banido até",
              type: "date",
              hint: "Em branco, o banimento fica sem prazo.",
              optional: true,
            },
          ]}
          run={(values) =>
            userAction(user.id, "ban", { reason: values.reason, until: values.until || null })
          }
          onDone={update}
          onClose={close}
        />
      )}
      {open === "unban" && (
        <ActionDialog
          title={`Desbanir ${user.nickname}`}
          submit="Desbanir"
          fields={[REASON]}
          run={(values) => userAction(user.id, "unban", values)}
          onDone={update}
          onClose={close}
        />
      )}
      {open === "dp" && (
        <ActionDialog
          title={`Ajustar o DP de ${user.nickname}`}
          submit="Ajustar o DP"
          fields={[
            {
              name: "amount",
              label: "Quanto DP",
              type: "number",
              hint: "Use um número negativo para tirar DP. O saldo não fica negativo.",
            },
            REASON,
          ]}
          run={(values) =>
            userAction(user.id, "dp", { amount: Number(values.amount), reason: values.reason })
          }
          onDone={update}
          onClose={close}
        />
      )}
      {open && typeof open === "object" && (
        <ActionDialog
          title={`Encerrar a partida ${open.match}`}
          submit="Encerrar sem prêmio"
          danger
          fields={[REASON]}
          run={(values) => finishMatch(open.match, values.reason ?? "")}
          onDone={() => detail.refetch()}
          onClose={close}
        />
      )}
    </main>
  );
}

function DetailSections(props: { data: AdminUserDetail; onFinish: (match: number) => void }) {
  const { data } = props;
  return (
    <div className="admin-sections">
      <section aria-labelledby="admin-matches">
        <h2 id="admin-matches">Partidas recentes</h2>
        {data.matches.length === 0 && <p>Nenhuma partida.</p>}
        <ul className="admin-rows">
          {data.matches.map((match) => (
            <li key={match.id}>
              <span>
                Partida {match.id} contra {match.opponent ?? "conta apagada"}, em{" "}
                {day(match.started_at)}
              </span>
              <span className="hint">
                {match.status === "dueling"
                  ? "Em andamento"
                  : match.won === null
                    ? "Sem vencedor"
                    : match.won
                      ? "Venceu"
                      : "Perdeu"}
              </span>
              {match.status === "dueling" && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => props.onFinish(match.id)}
                >
                  Encerrar
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="admin-dp">
        <h2 id="admin-dp">Extrato de DP</h2>
        {data.dp.length === 0 && <p>Nenhum lançamento.</p>}
        <ul className="admin-rows">
          {data.dp.map((row, index) => (
            <li key={`${row.created_at}-${index}`}>
              <span>
                {row.amount > 0 ? "+" : ""}
                {row.amount.toLocaleString("pt-BR")} DP: {LEDGER[row.reason] ?? row.reason}
                {row.note ? ` (${row.note})` : ""}
              </span>
              <span className="hint">
                Saldo {row.balance_after.toLocaleString("pt-BR")}, em {moment(row.created_at)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="admin-decks">
        <h2 id="admin-decks">Decks e coleção</h2>
        <p>
          {data.collection.cards.toLocaleString("pt-BR")} cartas diferentes,{" "}
          {data.collection.copies.toLocaleString("pt-BR")} cópias.
        </p>
        {data.decks.length === 0 ? (
          <p>Nenhum deck.</p>
        ) : (
          <ul className="admin-rows">
            {data.decks.map((deck) => (
              <li key={deck.id}>
                <span>{deck.name}</span>
                <span className="hint">Mudou em {day(deck.updated_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="admin-characters">
        <h2 id="admin-characters">Vitórias contra personagens</h2>
        {data.characters.length === 0 ? (
          <p>Nenhuma vitória.</p>
        ) : (
          <ul className="admin-rows">
            {data.characters.map((row) => (
              <li key={row.name}>
                <span>{row.name}</span>
                <span className="hint">
                  {row.wins} {row.wins === 1 ? "vitória" : "vitórias"}, a primeira em{" "}
                  {day(row.first_win_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="admin-actions">
        <h2 id="admin-actions">Ações do admin nesta conta</h2>
        {data.actions.length === 0 && <p>Nenhuma ação.</p>}
        <ActionRows actions={data.actions} />
      </section>
    </div>
  );
}

function ActionRows({ actions }: { actions: AdminAction[] }) {
  return (
    <ul className="admin-rows">
      {actions.map((action) => (
        <li key={action.id}>
          <span>
            <strong>{KINDS[action.kind]}</strong>
            {change(action) && `: ${change(action)}`}
            {action.user && (
              <>
                {" "}
                em <Link to={`/admin/jogadores/${action.user_id}`}>{action.user}</Link>
              </>
            )}
            {action.bug_report_id && (
              <>
                {" "}
                no{" "}
                <Link to={`/admin/reports/${action.bug_report_id}`}>
                  report nº {action.bug_report_id}
                </Link>
              </>
            )}
          </span>
          <span>Motivo: {action.reason}</span>
          <span className="hint">
            {action.admin ? `Por ${action.admin}` : "Pelo workflow do banco"}, em{" "}
            {moment(action.created_at)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function AdminActionsPage() {
  usePageTitle("Admin: histórico");
  return (
    <AdminOnly title="Admin">
      <ActionHistory />
    </AdminOnly>
  );
}

function ActionHistory() {
  const [params, setParams] = useSearchParams();
  const filters = {
    kind: params.get("tipo") ?? "",
    user_id: params.get("jogador") ?? "",
    from: params.get("de") ?? "",
    to: params.get("ate") ?? "",
  };
  const actions = useAdminActions(filters);
  const rows = actions.data?.pages.flatMap((page) => page.data) ?? [];
  const filter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };

  return (
    <main className="page admin-page">
      <h1>Histórico do admin</h1>
      <AdminNav />
      <div className="admin-filters">
        <div className="field">
          <label htmlFor="admin-kind">Tipo</label>
          <select
            id="admin-kind"
            value={filters.kind}
            onChange={(event) => filter("tipo", event.target.value)}
          >
            <option value="">Todos</option>
            {Object.entries(KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="admin-from">De</label>
          <input
            id="admin-from"
            type="date"
            value={filters.from}
            onChange={(event) => filter("de", event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="admin-to">Até</label>
          <input
            id="admin-to"
            type="date"
            value={filters.to}
            onChange={(event) => filter("ate", event.target.value)}
          />
        </div>
        {filters.user_id && (
          <button type="button" className="secondary" onClick={() => filter("jogador", "")}>
            Ver de todos os jogadores
          </button>
        )}
      </div>
      {actions.isError && (
        <LoadError
          what="o histórico"
          error={actions.error}
          onRetry={() => void actions.refetch()}
        />
      )}
      {actions.isSuccess && rows.length === 0 && <p>Nenhuma ação com estes filtros.</p>}
      <ActionRows actions={rows} />
      {actions.hasNextPage && (
        <p className="actions">
          <button
            type="button"
            className="secondary"
            disabled={actions.isFetchingNextPage}
            onClick={() => actions.fetchNextPage()}
          >
            Carregar mais
          </button>
        </p>
      )}
    </main>
  );
}
