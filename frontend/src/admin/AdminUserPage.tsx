import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, Link } from "react-router";
import { ApiError } from "../api.ts";
import { LoadError } from "../LoadError.tsx";
import { PageNotice } from "../PageNotice.tsx";
import { ActionDialog } from "./ActionDialog.tsx";
import { useAdminUser, type AdminUserDetail, userAction, finishMatch } from "./api.ts";
import { day, moment } from "../dates.ts";
import { LEDGER } from "./format.ts";
import { queryKeys } from "../queryKeys.ts";
import { AdminOnly } from "./AdminOnly.tsx";
import { AdminNav } from "./AdminNav.tsx";
import { UserChips } from "./UserChips.tsx";
import { ActionRows } from "./ActionRows.tsx";

const REASON = { name: "reason", label: "Motivo" };

export function AdminUserPage() {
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

  if (detail.error instanceof ApiError && detail.error.status === 404) {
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
        <LoadError what="o jogador" query={detail} />
        {!detail.isError && <p role="status">Carregando o jogador…</p>}
      </PageNotice>
    );
  }

  const data = detail.data;
  const { user } = data;
  const update = (next: AdminUserDetail) => client.setQueryData(queryKeys.admin.user(id), next);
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
