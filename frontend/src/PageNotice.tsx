import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

// Página curta, só com o título e um aviso: carregando, não encontrado, entrar na conta.
export function PageNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="page narrow">
      <h1>{title}</h1>
      {children}
    </main>
  );
}

// A página precisa da conta: o convite para entrar, com o motivo ("para jogar").
export function SignInFirst({ title, reason }: { title: string; reason: string }) {
  const { pathname, search } = useLocation();
  return (
    <PageNotice title={title}>
      <p>
        <Link to="/entrar" state={{ from: pathname + search }}>
          Entre na sua conta
        </Link>{" "}
        {reason}.
      </p>
    </PageNotice>
  );
}

export function LoadError(props: { what: string; error: Error; onRetry: () => void }) {
  return (
    <div role="alert" className="load-error">
      <p>
        Não deu para carregar {props.what}. {props.error.message}
      </p>
      <button type="button" className="secondary" onClick={props.onRetry}>
        Tentar de novo
      </button>
    </div>
  );
}
