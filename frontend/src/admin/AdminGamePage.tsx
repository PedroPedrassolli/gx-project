import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../api.ts";
import { useCatalog } from "../catalog/data.ts";
import { LoadError } from "../PageNotice.tsx";
import { usePageTitle } from "../pageTitle.ts";
import { PasswordDialog } from "./AdminDialogs.tsx";
import { AdminNav, AdminOnly } from "./AdminPages.tsx";
import { resetSetting, saveSetting, SETTINGS_KEY, useSettings, type Setting } from "./api.ts";
import { moment } from "../dates.ts";
import { chances, RARITIES, SETTINGS } from "./format.ts";
import { ExternalLink } from "../ExternalLink.tsx";

const BANLIST_FILE =
  "https://github.com/PedroPedrassolli/gx-project/blob/main/backend/db/seeds/jogo/banlist.yml";

const ANTI_FARM: Record<string, string> = {
  short_turns: "Duelo curto: menos de quantos turnos",
  short_minutes: "Duelo curto: menos de quantos minutos",
  short_dp: "DP do duelo curto",
  daily_cap: "Teto diário de DP em duelos",
};

const SWITCHES = ["shop", "characters", "rooms", "sign_up"];

const BANLIST: Record<string, string> = {
  forbidden: "Proibidas",
  limited: "Limitadas",
  semi_limited: "Semilimitadas",
};

type Values = Record<string, number | boolean | string>;

export function AdminGamePage() {
  usePageTitle("Admin: jogo");
  return (
    <AdminOnly title="Admin">
      <GameSettings />
    </AdminOnly>
  );
}

function GameSettings() {
  const settings = useSettings();
  const [notices, setNotices] = useState<Record<string, string>>({});
  const find = (key: string) => settings.data?.find((item) => item.key === key);
  const notice = (key: string) => (message: string) => setNotices({ ...notices, [key]: message });

  return (
    <main className="page admin-page">
      <h1>Jogo</h1>
      <AdminNav />
      {settings.isError && (
        <LoadError
          what="os valores do jogo"
          error={settings.error}
          onRetry={() => void settings.refetch()}
        />
      )}
      {settings.data &&
        ["rarity_weights", "anti_farm", ...SWITCHES].map((key) => {
          const item = find(key);
          return (
            item && (
              <SettingForm
                key={`${key}-${item.version}`}
                item={item}
                notice={notices[key]}
                onNotice={notice(key)}
              />
            )
          );
        })}
      <Banlists />
    </main>
  );
}

function SettingForm(props: {
  item: Setting;
  notice?: string;
  onNotice: (message: string) => void;
}) {
  const { item } = props;
  const client = useQueryClient();
  const [values, setValues] = useState<Values>(item.value);
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState<"save" | "reset" | null>(null);
  const change = useMutation({
    mutationFn: (kind: "save" | "reset") =>
      kind === "save" ? saveSetting(item, values, reason) : resetSetting(item, reason),
    onSuccess: (list) => {
      props.onNotice("");
      client.setQueryData(SETTINGS_KEY, list);
    },
    onError: (error, kind) => {
      if (!(error instanceof ApiError)) return;
      if (error.status === 428) setAsking(kind);
      if (error.status === 409) {
        props.onNotice(error.message);
        void client.invalidateQueries({ queryKey: SETTINGS_KEY });
      }
    },
  });
  const error =
    change.error instanceof ApiError && [409, 428].includes(change.error.status)
      ? null
      : change.error;
  const sum =
    item.key === "rarity_weights"
      ? Object.values(values).reduce<number>((total, weight) => total + Number(weight), 0)
      : 100;
  const id = `setting-${item.key}`;

  return (
    <section aria-labelledby={id} className="admin-setting">
      <h2 id={id}>{SETTINGS[item.key]}</h2>
      <p className="hint">
        {item.changed_by
          ? `Mudado por ${item.changed_by} em ${moment(item.changed_at ?? "")}.`
          : "Padrão do código."}
      </p>
      {props.notice && (
        <p role="alert" className="form-error">
          {props.notice} O valor abaixo é o de agora.
        </p>
      )}
      <form
        className="admin-setting-form"
        onSubmit={(event) => {
          event.preventDefault();
          change.mutate("save");
        }}
      >
        <Fields item={item} values={values} onChange={setValues} />
        {item.key === "rarity_weights" && <Chances values={values} sum={sum} />}
        <div className="field">
          <label htmlFor={`${id}-reason`}>Motivo</label>
          <input
            id={`${id}-reason`}
            type="text"
            required
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="form-error">
            {error.message}
          </p>
        )}
        <p className="actions">
          <button type="submit" className="cta" disabled={change.isPending || sum !== 100}>
            Salvar
          </button>
          {item.version > 0 && (
            <button
              type="button"
              className="secondary"
              disabled={change.isPending}
              onClick={() => (reason.trim() ? change.mutate("reset") : setReasonHint(id))}
            >
              Voltar ao padrão
            </button>
          )}
        </p>
      </form>
      {asking && (
        <PasswordDialog
          onConfirmed={() => {
            setAsking(null);
            change.mutate(asking);
          }}
          onClose={() => setAsking(null)}
        />
      )}
    </section>
  );
}

function setReasonHint(id: string) {
  const input = document.getElementById(`${id}-reason`);
  if (input instanceof HTMLInputElement) input.reportValidity();
}

function Fields(props: { item: Setting; values: Values; onChange: (values: Values) => void }) {
  const { item, values } = props;
  const set = (name: string, value: number | boolean | string) =>
    props.onChange({ ...values, [name]: value });

  if (SWITCHES.includes(item.key)) {
    return (
      <>
        <label className="choice">
          <input
            type="checkbox"
            checked={values.enabled === true}
            onChange={(event) => set("enabled", event.target.checked)}
          />
          Ligado
        </label>
        <div className="field">
          <label htmlFor={`${item.key}-message`}>Mensagem quando estiver desligado</label>
          <input
            id={`${item.key}-message`}
            type="text"
            maxLength={200}
            placeholder="Em manutenção. Volte daqui a pouco."
            value={String(values.message ?? "")}
            onChange={(event) => set("message", event.target.value)}
          />
        </div>
      </>
    );
  }

  const labels = item.key === "rarity_weights" ? RARITIES : ANTI_FARM;
  return (
    <div className="admin-numbers">
      {Object.keys(item.default).map((name) => (
        <div className="field" key={name}>
          <label htmlFor={`${item.key}-${name}`}>{labels[name]}</label>
          <input
            id={`${item.key}-${name}`}
            type="number"
            inputMode="numeric"
            required
            value={String(values[name] ?? "")}
            onChange={(event) =>
              set(name, event.target.value === "" ? "" : Number(event.target.value))
            }
          />
          <span className="hint">Padrão: {String(item.default[name])}</span>
        </div>
      ))}
    </div>
  );
}

function Chances(props: { values: Values; sum: number }) {
  const weights = Object.fromEntries(
    Object.entries(props.values).map(([rarity, weight]) => [rarity, Number(weight) || 0]),
  );
  const result = chances(weights);
  return (
    <div className="admin-chances" aria-live="polite">
      <p className={props.sum === 100 ? "hint" : "form-error"}>
        Soma: {props.sum}
        {props.sum === 100 ? "." : ". Precisa dar 100."}
      </p>
      <p className="hint">Em cada carta do pacote: {result.card.join(", ")}.</p>
      <p className="hint">Na última carta (rara ou melhor): {result.last.join(", ")}.</p>
    </div>
  );
}

function Banlists() {
  const catalog = useCatalog({ prefetchDetails: false });
  const groups = Object.entries(BANLIST).map(([status, label]) => ({
    label,
    cards: (catalog.data?.cards ?? []).filter((card) => card.banlist === status),
  }));
  return (
    <section aria-labelledby="admin-banlists" className="admin-setting">
      <h2 id="admin-banlists">Banlist</h2>
      <p className="hint">
        Só leitura: mudar a banlist é por PR no{" "}
        <ExternalLink href={BANLIST_FILE}>arquivo da banlist no GitHub</ExternalLink>, porque a
        importação do banco sobrescreveria uma mudança feita aqui.
      </p>
      {groups.map((group) => (
        <BanlistGroup key={group.label} label={group.label}>
          {group.cards.map((card) => (
            <li key={card.id}>{card.name}</li>
          ))}
        </BanlistGroup>
      ))}
    </section>
  );
}

function BanlistGroup(props: { label: string; children: ReactNode[] }) {
  return (
    <details className="admin-banlist">
      <summary>
        {props.label} ({props.children.length})
      </summary>
      <ul>{props.children}</ul>
    </details>
  );
}
