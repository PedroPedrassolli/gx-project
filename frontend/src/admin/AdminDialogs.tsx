import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ApiError } from "../api.ts";
import { TextField } from "../account/TextField.tsx";
import { PlainDialog } from "../duel/DuelDialogs.tsx";
import { confirmPassword } from "./api.ts";

export type ActionField = {
  name: string;
  label: string;
  type?: string;
  hint?: string;
  optional?: boolean;
};

const needsPassword = (error: unknown) => error instanceof ApiError && error.status === 428;

export function ActionDialog<T>(props: {
  title: string;
  submit: string;
  danger?: boolean;
  fields: ActionField[];
  run: (values: Record<string, string>) => Promise<T>;
  onDone: (result: T) => void;
  onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState(false);
  const action = useMutation({
    mutationFn: () => props.run(values),
    onSuccess: (result) => {
      props.onDone(result);
      props.onClose();
    },
    onError: (error) => setAsking(needsPassword(error)),
  });
  const error = needsPassword(action.error) ? null : action.error;

  return (
    <PlainDialog id="admin-dialog-title" title={props.title} open onClose={props.onClose}>
      {asking ? (
        <PasswordForm
          onConfirmed={() => {
            setAsking(false);
            action.mutate();
          }}
        />
      ) : (
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            action.mutate();
          }}
        >
          {props.fields.map((field) => (
            <TextField
              key={field.name}
              label={field.label}
              type={field.type}
              hint={field.hint}
              required={!field.optional}
              value={values[field.name] ?? ""}
              onChange={(value) => setValues({ ...values, [field.name]: value })}
            />
          ))}
          {error && (
            <p role="alert" className="form-error">
              {error.message}
            </p>
          )}
          <button
            type="submit"
            className={props.danger ? "danger" : "cta"}
            disabled={action.isPending}
          >
            {props.submit}
          </button>
        </form>
      )}
    </PlainDialog>
  );
}

export function PasswordDialog(props: { onConfirmed: () => void; onClose: () => void }) {
  return (
    <PlainDialog id="admin-password-title" title="Confirme sua senha" open onClose={props.onClose}>
      <PasswordForm onConfirmed={props.onConfirmed} />
    </PlainDialog>
  );
}

function PasswordForm(props: { onConfirmed: () => void }) {
  const [password, setPassword] = useState("");
  const confirm = useMutation({
    mutationFn: () => confirmPassword(password),
    onSuccess: props.onConfirmed,
  });
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        confirm.mutate();
      }}
    >
      <p>Faz mais de 15 minutos que você digitou a senha. Confirme para continuar.</p>
      <TextField
        label="Sua senha"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
      {confirm.error && (
        <p role="alert" className="form-error">
          {confirm.error.message}
        </p>
      )}
      <button type="submit" className="cta" disabled={confirm.isPending || password === ""}>
        Confirmar a senha
      </button>
    </form>
  );
}
