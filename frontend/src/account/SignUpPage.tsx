import { useId, useState, type FormEvent } from "react";
import { MaintenanceNotice } from "../Maintenance.tsx";
import { useMaintenance } from "../useMaintenance.ts";
import { Link } from "react-router";
import { ApiError } from "../api.ts";
import { useSignUp } from "./api.ts";
import { TextField } from "./TextField.tsx";
import { useFirstErrorFocus } from "./useFirstErrorFocus.ts";
import { sentence } from "../format.ts";
import { SpamHint } from "./SpamHint.tsx";
import { BusyButton } from "../BusyButton.tsx";
import { AuthCall } from "./AuthCall.tsx";
import { DonePage } from "./DonePage.tsx";
import "./auth.css";

const EMPTY = { email: "", password: "", nickname: "", birth_date: "" };

export function SignUpPage() {
  const signUp = useSignUp();
  const [form, setForm] = useState(EMPTY);
  const [accepted, setAccepted] = useState(false);
  const signUpOff = useMaintenance("sign_up");
  const fields = signUp.error instanceof ApiError ? signUp.error.fields : {};
  const formRef = useFirstErrorFocus(signUp.error);
  const change = (name: keyof typeof EMPTY) => (value: string) =>
    setForm({ ...form, [name]: value });

  function submit(event: FormEvent) {
    event.preventDefault();
    signUp.mutate({ ...form, terms_accepted: accepted });
  }

  if (signUpOff) return <MaintenanceNotice title="Criar conta" message={signUpOff} />;
  if (signUp.isSuccess) {
    return (
      <DonePage title="Conta criada!" to="/jogar" action="Jogar o primeiro duelo">
        Mandamos um link para <strong>{form.email}</strong>. Abra para confirmar seu e-mail.{" "}
        <SpamHint /> Seu primeiro deck já está pronto.
      </DonePage>
    );
  }

  return (
    <main className="page sign-in-page">
      <AuthCall />
      <section className="sign-in-panel" aria-labelledby="sign-up-title">
        <h1 id="sign-up-title">Criar conta</h1>
        <form ref={formRef} className="form" onSubmit={submit} noValidate>
          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={change("email")}
            errors={fields.email}
          />
          <TextField
            label="Senha"
            type="password"
            autoComplete="new-password"
            hint="8 caracteres ou mais."
            value={form.password}
            onChange={change("password")}
            errors={fields.password}
          />
          <TextField
            label="Apelido"
            autoComplete="nickname"
            hint="De 3 a 20 caracteres: letras sem acento, números, _ e -. É o nome que os outros veem."
            value={form.nickname}
            onChange={change("nickname")}
            errors={fields.nickname}
          />
          <TextField
            label="Data de nascimento"
            type="date"
            autoComplete="bday"
            hint="Para saber se você tem 13 anos ou mais. Guardamos só a faixa de idade, não a data."
            value={form.birth_date}
            onChange={change("birth_date")}
            errors={fields.birth_date}
          />
          <TermsCheckbox checked={accepted} onChange={setAccepted} errors={fields.terms} />
          {signUp.error && (
            <p role="alert" className="form-error">
              {signUp.error instanceof ApiError
                ? signUp.error.message
                : "Sem conexão. Tente de novo."}
            </p>
          )}
          <BusyButton type="submit" className="cta" busy={signUp.isPending}>
            {signUp.isPending ? "Criando…" : "Criar conta"}
          </BusyButton>
        </form>
        <p className="sign-in-new">
          Já tem conta? <Link to="/entrar">Entrar</Link>
        </p>
      </section>
    </main>
  );
}

type TermsProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  errors?: string[];
};

function TermsCheckbox({ checked, onChange, errors = [] }: TermsProps) {
  const errorId = useId();
  const invalid = errors.length > 0;

  return (
    <div className="form-field">
      <label className="checkbox">
        <input
          type="checkbox"
          checked={checked}
          required
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>
          Li e aceito os{" "}
          <Link to="/termos" target="_blank">
            Termos de uso
            <span className="visually-hidden"> (abre em outra aba)</span>
          </Link>{" "}
          e a{" "}
          <Link to="/privacidade" target="_blank">
            Política de privacidade
            <span className="visually-hidden"> (abre em outra aba)</span>
          </Link>
          .
        </span>
      </label>
      {invalid && (
        <p id={errorId} className="field-error">
          {errors.map(sentence).join(" ")}
        </p>
      )}
    </div>
  );
}
