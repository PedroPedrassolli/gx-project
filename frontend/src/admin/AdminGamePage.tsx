import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../api.ts";
import { useCatalog } from "../catalog/api.ts";
import { LoadError } from "../LoadError.tsx";
import { PasswordDialog } from "./PasswordDialog.tsx";
import { AdminNav } from "./AdminNav.tsx";
import { AdminOnly } from "./AdminOnly.tsx";
import { resetSetting, saveSetting, useSettings, type Setting } from "./api.ts";
import { moment } from "../dates.ts";
import { chances, RARITIES } from "../shop/chances.ts";
import { SETTINGS } from "./format.ts";
import { ExternalLink } from "../ExternalLink.tsx";
import { displayName } from "../catalog/cards.ts";
import { queryKeys } from "../queryKeys.ts";
import { BusyButton } from "../BusyButton.tsx";

const BANLIST_FILE =
  "https://github.com/PedroPedrassolli/duel-project/blob/main/backend/db/seeds/jogo/banlist.yml";

const NUMBERS: Record<string, string> = {
  ...RARITIES,
  short_turns: "Duelo curto: menos de quantos turnos",
  short_minutes: "Duelo curto: menos de quantos minutos",
  short_dp: "DP do duelo curto",
  daily_cap: "Teto diário de DP em duelos",
  percent: "Prêmio a mais por época de diferença (%)",
};

const SWITCHES = ["shop", "characters", "rooms", "sign_up"];

const BANLIST: Record<string, string> = {
  forbidden: "Proibidas",
  limited: "Limitadas",
  semi_limited: "Semilimitadas",
};

type Values = Record<string, number | boolean | string>;

export function AdminGamePage() {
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
      <LoadError what="os valores do jogo" query={settings} />
      {settings.data &&
        ["rarity_weights", "anti_farm", "era_bonus", ...SWITCHES].map((key) => {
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
      client.setQueryData(queryKeys.admin.settings, list);
    },
    onError: (error, kind) => {
      if (!(error instanceof ApiError)) return;
      if (error.status === 428) setAsking(kind);
      if (error.status === 409) {
        props.onNotice(error.message);
        void client.invalidateQueries({ queryKey: queryKeys.admin.settings });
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
          <BusyButton type="submit" className="cta" busy={change.isPending} disabled={sum !== 100}>
            Salvar
          </BusyButton>
          {item.version > 0 && (
            <BusyButton
              type="button"
              className="secondary"
              busy={change.isPending}
              onClick={() => (reason.trim() ? change.mutate("reset") : setReasonHint(id))}
            >
              Voltar ao padrão
            </BusyButton>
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

  return <Numbers item={item} names={Object.keys(item.default)} values={values} onChange={set} />;
}

function Numbers(props: {
  item: Setting;
  names: string[];
  values: Values;
  onChange: (name: string, value: number | string) => void;
}) {
  const { item, values } = props;
  return (
    <div className="admin-numbers">
      {props.names.map((name) => (
        <div className="field" key={name}>
          <label htmlFor={`${item.key}-${name}`}>{NUMBERS[name]}</label>
          <input
            id={`${item.key}-${name}`}
            type="number"
            inputMode="numeric"
            required
            value={String(values[name] ?? "")}
            onChange={(event) =>
              props.onChange(name, event.target.value === "" ? "" : Number(event.target.value))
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
    names: (catalog.data?.cards ?? [])
      .filter((card) => card.banlist === status)
      .map((card) => displayName(card, "pt"))
      .sort((a, b) => a.localeCompare(b, "pt-BR")),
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
          {group.names.map((name) => (
            <li key={name}>{name}</li>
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
