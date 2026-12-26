import {
  useState,
  useEffect,
  Suspense,
  type ReactNode,
  useRef,
  useLayoutEffect,
  type MouseEvent,
} from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation, useMatches, Link, Outlet } from "react-router";
import { type User } from "./api.ts";
import { useSession, resendVerification } from "./account/api.ts";
import { SpamHint } from "./account/SpamHint.tsx";
import { BRAND } from "./brand.ts";
import { markNavigation, routeTitle, focusHeading } from "./pageTitle.ts";
import { AvatarBadge } from "./account/AvatarBadge.tsx";
import { ErrorBoundary } from "./report/ErrorBoundary.tsx";
import { FloatingReportButton } from "./report/FloatingReportButton.tsx";
import { ReportRoot } from "./report/ReportDialog.tsx";
import { ExternalLink } from "./ExternalLink.tsx";
import { readHomeSnapshot } from "./homeSnapshot.ts";
import { BusyButton } from "./BusyButton.tsx";
import { LoadError } from "./LoadError.tsx";
import { PageNotice } from "./PageNotice.tsx";

export function Layout() {
  const session = useSession();
  const user = session.data?.user;
  const visitor = session.isSuccess && !user;
  const duel = user ? session.data?.duel : null;
  const room = user && !duel ? session.data?.room : null;
  const { pathname } = useLocation();
  const matches = useMatches();
  const [firstPath] = useState(pathname);
  const inDuel = /^\/duelo\/\d+$/.test(pathname);
  const topbar = useHeaderHeight();
  if (pathname !== firstPath) markNavigation();
  const [waitedForSession, setWaitedForSession] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaitedForSession(true), SESSION_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
  const [quickHome] = useState(() => pathname === "/" && readHomeSnapshot() !== null);
  const contentReady = !session.isPending || waitedForSession || quickHome;
  const accountMissing =
    session.isError && !session.data && !quickHome && !WITHOUT_ACCOUNT.test(pathname);

  return (
    <div className={inDuel ? "shell in-duel" : "shell"}>
      <title>{routeTitle(BRAND, matches)}</title>
      <a className="skip-link" href="#conteudo" onClick={skipToContent}>
        Pular para o conteúdo
      </a>
      <header className="topbar" ref={topbar}>
        <Link to="/" className="brand">
          <BrandMark />
          <span className="brand-name">{BRAND}</span>
        </Link>
        <nav className="mainnav" aria-label="Principal">
          {(visitor ? VISITOR_MENU : user?.role === "admin" ? ADMIN_MENU : PLAYER_MENU).map(
            (item) => (
              <Link
                key={item.to}
                to={item.to}
                aria-current={item.match.test(pathname) ? "page" : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ),
          )}
        </nav>
        {user && (
          <div className="account">
            <span className="wallet-chip">{user.dp.toLocaleString("pt-BR")} DP</span>
            <span className="level-chip">Nível {user.level}</span>
            <Link to="/perfil" className="avatar-link">
              <AvatarBadge nickname={user.nickname} avatar={user.avatar} />
              <span className="nickname">{user.nickname}</span>
            </Link>
          </div>
        )}
      </header>
      {user && !user.email_verified && !inDuel && <ConfirmEmailNotice user={user} />}
      {duel && pathname !== "/" && pathname !== `/duelo/${duel.match_id}` && (
        <p className="notice" role="status">
          Você tem um duelo em andamento.{" "}
          <Link to={`/duelo/${duel.match_id}`}>Voltar para a mesa</Link>
        </p>
      )}
      {room && !pathname.startsWith("/salas") && (
        <p className="notice" role="status">
          Você está na sala {room.code}. <Link to={`/salas/${room.code}`}>Voltar para a sala</Link>
        </p>
      )}
      <div id="conteudo" tabIndex={-1} hidden={!contentReady}>
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<Loading />}>
            {accountMissing ? (
              <PageNotice title={BRAND}>
                <LoadError what="o jogo" query={session} />
              </PageNotice>
            ) : (
              <Outlet />
            )}
            <FocusHeading key={pathname} />
          </Suspense>
        </ErrorBoundary>
      </div>
      {!contentReady && <Loading />}
      {contentReady && !inDuel && <SiteFooter />}
      {!inDuel && <FloatingReportButton />}
      <ReportRoot />
    </div>
  );
}

type MenuItem = { to: string; label: string; icon: ReactNode; match: RegExp };

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

const HOME_ITEM: MenuItem = {
  to: "/",
  label: "Início",
  match: /^\/$/,
  icon: (
    <Icon>
      <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" />
    </Icon>
  ),
};

const PLAYER_MENU: MenuItem[] = [
  HOME_ITEM,
  {
    to: "/jogar",
    label: "Jogar",
    match: /^\/(jogar|personagens|salas|duelo)/,
    icon: (
      <Icon>
        <rect x="2.5" y="5" width="9" height="13" rx="1.5" transform="rotate(-12 7 11.5)" />
        <rect x="12.5" y="5" width="9" height="13" rx="1.5" transform="rotate(12 17 11.5)" />
      </Icon>
    ),
  },
  {
    to: "/decks",
    label: "Decks",
    match: /^\/decks/,
    icon: (
      <Icon>
        <rect x="8" y="3" width="11" height="15" rx="1.5" />
        <path d="M5 7v12.5A1.5 1.5 0 0 0 6.5 21H15" />
      </Icon>
    ),
  },
  {
    to: "/colecao",
    label: "Coleção",
    match: /^\/(colecao|cartas)/,
    icon: (
      <Icon>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
      </Icon>
    ),
  },
  {
    to: "/loja",
    label: "Loja",
    match: /^\/loja/,
    icon: (
      <Icon>
        <path d="M6 3h12l1 4H5z" />
        <path d="M5 7h14v14H5z" />
        <path d="M9.5 12h5" />
      </Icon>
    ),
  },
];

const ADMIN_MENU: MenuItem[] = [
  ...PLAYER_MENU,
  {
    to: "/admin",
    label: "Admin",
    match: /^\/admin/,
    icon: (
      <Icon>
        <path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.3 7.5 9.5 4.3-1.2 7.5-5 7.5-9.5V6z" />
        <path d="m9 12 2 2 4-4" />
      </Icon>
    ),
  },
];

const VISITOR_MENU: MenuItem[] = [
  HOME_ITEM,
  {
    to: "/cartas",
    label: "Cartas",
    match: /^\/cartas/,
    icon: (
      <Icon>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M8 7h8M8 17h5" />
      </Icon>
    ),
  },
  {
    to: "/entrar",
    label: "Entrar",
    match: /^\/entrar/,
    icon: (
      <Icon>
        <path d="M14 4h5v16h-5" />
        <path d="M3 12h11M10 8l4 4-4 4" />
      </Icon>
    ),
  },
  {
    to: "/cadastro",
    label: "Criar conta",
    match: /^\/cadastro/,
    icon: (
      <Icon>
        <circle cx="10" cy="8" r="4" />
        <path d="M3 21c0-4 3-7 7-7s7 3 7 7M19 8v6M16 11h6" />
      </Icon>
    ),
  },
];

function useHeaderHeight() {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--header-h", `${element.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return ref;
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 34 28" aria-hidden="true">
      <rect
        className="red"
        x="10"
        y="3"
        width="14"
        height="20"
        rx="2"
        transform="rotate(-20 17 25)"
      />
      <rect className="yellow" x="10" y="3" width="14" height="20" rx="2" />
      <rect
        className="blue"
        x="10"
        y="3"
        width="14"
        height="20"
        rx="2"
        transform="rotate(20 17 25)"
      />
    </svg>
  );
}

const SESSION_WAIT_MS = 1000;
const WITHOUT_ACCOUNT =
  /^\/(cartas|termos|privacidade|entrar|cadastro|esqueci-a-senha|nova-senha|verificar-email)\/?$/;

function Loading() {
  return (
    <main className="page">
      <p role="status">Carregando…</p>
    </main>
  );
}

function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  document.getElementById("conteudo")?.focus();
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>
        Projeto de fã, sem fins lucrativos. Yu-Gi-Oh! é marca registrada da Konami; este projeto não
        tem ligação com a Konami nem é aprovado por ela. Dados das cartas da{" "}
        <ExternalLink href="https://yugipedia.com">Yugipedia</ExternalLink> (
        <ExternalLink href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br">
          CC BY-SA
        </ExternalLink>
        ) e imagens do <ExternalLink href="https://ygoprodeck.com">YGOPRODeck</ExternalLink>.
      </p>
      <ul className="footer-links">
        <li>
          <Link to="/termos">Termos de uso</Link>
        </li>
        <li>
          <Link to="/privacidade">Privacidade</Link>
        </li>
      </ul>
    </footer>
  );
}

function ConfirmEmailNotice({ user }: { user: User }) {
  const resend = useMutation({ mutationFn: resendVerification });

  return (
    <p className="notice" role="status">
      Confirme seu e-mail: mandamos um link para <strong>{user.email}</strong>. <SpamHint />{" "}
      {resend.isSuccess ? (
        "Mandamos de novo."
      ) : (
        <BusyButton
          type="button"
          className="link-button"
          busy={resend.isPending}
          onClick={() => resend.mutate()}
        >
          Mandar de novo
        </BusyButton>
      )}
      {resend.error && " Não deu para mandar agora; tente daqui a pouco."}
    </p>
  );
}

function FocusHeading() {
  useEffect(focusHeading, []);
  return null;
}
