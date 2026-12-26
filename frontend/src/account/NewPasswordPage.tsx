import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useSearchParams, Link } from "react-router";
import { ApiError } from "../api.ts";
import { useFirstErrorFocus } from "./useFirstErrorFocus.ts";
import { DonePage } from "./DonePage.tsx";
import { TextField } from "./TextField.tsx";
import { errorMessage } from "./errorMessage.ts";
import { resetPassword } from "./api.ts";
import { BusyButton } from "../BusyButton.tsx";

export function NewPasswordPage() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState("");
  const reset = useMutation({
    mutationFn: () => resetPassword(params.get("token") ?? "", password),
  });
  const fields = reset.error instanceof ApiError ? reset.error.fields : {};
  const form = useFirstErrorFocus(reset.error);

  function submit(event: FormEvent) {
    event.preventDefault();
    reset.mutate();
  }

  if (reset.isSuccess) {
    return (
      <DonePage title="Senha trocada!" to="/entrar" action="Entrar">
        Por segurança, saímos da sua conta em todos os aparelhos.
      </DonePage>
    );
  }

  return (
    <main className="page narrow">
      <h1>Criar senha nova</h1>
      <form ref={form} className="form" onSubmit={submit} noValidate>
        <TextField
          label="Senha nova"
          type="password"
          autoComplete="new-password"
          hint="8 caracteres ou mais."
          value={password}
          onChange={setPassword}
          errors={fields.password}
        />
        {reset.error && (
          <p role="alert" className="form-error">
            {errorMessage(reset.error)}{" "}
            {!fields.password && <Link to="/esqueci-a-senha">Pedir outro link</Link>}
          </p>
        )}
        <BusyButton type="submit" className="cta" busy={reset.isPending}>
          Trocar a senha
        </BusyButton>
      </form>
    </main>
  );
}
