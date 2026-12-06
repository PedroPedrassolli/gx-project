import { lazy, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Navigate,
  type Params,
  Route,
  RouterProvider,
  useRouteError,
} from "react-router";
import { App } from "./App.tsx";
import { Layout, NotFound } from "./Layout.tsx";
import { catalogQuery, restoreCatalog } from "./catalog/data.ts";
import { ApiError } from "./api.ts";
import { SESSION_KEY } from "./account/session.ts";
import { recordPageErrors } from "./report/collect.ts";
import { watchInstall } from "./install/install.ts";
import { ErrorBoundary } from "./report/ErrorBoundary.tsx";
// Fontes do tema Holo (ADR 0015), servidas pelo próprio site (a CSP só aceita fontes daqui):
// Hanken Grotesk no texto e Oxanium nos títulos, números e botões. As duas são variáveis (um
// arquivo para todos os pesos) e o navegador só baixa o alfabeto latino, que cobre o português.
import "@fontsource-variable/hanken-grotesk/wght.css";
import "@fontsource-variable/oxanium/index.css";
import "./styles.css";

// Cada página vira um arquivo JS baixado só quando a pessoa abre: a página inicial não
// carrega o código do catálogo nem do Deck Edit. O Layout mostra "Carregando…" enquanto isso.
const Catalog = lazy(() => import("./catalog/Catalog.tsx").then((m) => ({ default: m.Catalog })));
const PlayPage = lazy(() => import("./play/PlayPage.tsx").then((m) => ({ default: m.PlayPage })));
const CollectionPage = lazy(() =>
  import("./collection/CollectionPage.tsx").then((m) => ({ default: m.CollectionPage })),
);
const ChallengesPage = lazy(() =>
  import("./challenges/ChallengesPage.tsx").then((m) => ({ default: m.ChallengesPage })),
);
const CharactersPage = lazy(() =>
  import("./characters/CharactersPage.tsx").then((m) => ({ default: m.CharactersPage })),
);
const ShopPage = lazy(() => import("./shop/ShopPage.tsx").then((m) => ({ default: m.ShopPage })));
const ConverterPage = lazy(() =>
  import("./shop/ConverterPage.tsx").then((m) => ({ default: m.ConverterPage })),
);
const DecksPage = lazy(() =>
  import("./decks/DecksPage.tsx").then((m) => ({ default: m.DecksPage })),
);
const DeckEditPage = lazy(() =>
  import("./decks/DeckEditPage.tsx").then((m) => ({ default: m.DeckEditPage })),
);
const LogInPage = lazy(() =>
  import("./account/LogInPage.tsx").then((m) => ({ default: m.LogInPage })),
);
const SignUpPage = lazy(() =>
  import("./account/SignUpPage.tsx").then((m) => ({ default: m.SignUpPage })),
);
const ReplaysPage = lazy(() =>
  import("./duel/ReplaysPage.tsx").then((m) => ({ default: m.ReplaysPage })),
);
const ProfilePage = lazy(() =>
  import("./account/ProfilePage.tsx").then((m) => ({ default: m.ProfilePage })),
);
const ForgotPasswordPage = lazy(() =>
  import("./account/PasswordPages.tsx").then((m) => ({ default: m.ForgotPasswordPage })),
);
const NewPasswordPage = lazy(() =>
  import("./account/PasswordPages.tsx").then((m) => ({ default: m.NewPasswordPage })),
);
const VerifyEmailPage = lazy(() =>
  import("./account/VerifyEmailPage.tsx").then((m) => ({ default: m.VerifyEmailPage })),
);
const RoomsPage = lazy(() =>
  import("./rooms/RoomsPage.tsx").then((m) => ({ default: m.RoomsPage })),
);
const RoomPage = lazy(() => import("./rooms/RoomPage.tsx").then((m) => ({ default: m.RoomPage })));
const DuelPage = lazy(() => import("./duel/DuelPage.tsx").then((m) => ({ default: m.DuelPage })));
const ReplayPage = lazy(() =>
  import("./duel/ReplayPage.tsx").then((m) => ({ default: m.ReplayPage })),
);
const AdminUsersPage = lazy(() =>
  import("./admin/AdminPages.tsx").then((m) => ({ default: m.AdminUsersPage })),
);
const AdminUserPage = lazy(() =>
  import("./admin/AdminPages.tsx").then((m) => ({ default: m.AdminUserPage })),
);
const AdminGamePage = lazy(() =>
  import("./admin/AdminGamePage.tsx").then((m) => ({ default: m.AdminGamePage })),
);
const AdminReportsPage = lazy(() =>
  import("./admin/AdminReportsPage.tsx").then((m) => ({ default: m.AdminReportsPage })),
);
const AdminReportPage = lazy(() =>
  import("./admin/AdminReportsPage.tsx").then((m) => ({ default: m.AdminReportPage })),
);
const AdminActionsPage = lazy(() =>
  import("./admin/AdminPages.tsx").then((m) => ({ default: m.AdminActionsPage })),
);
const TermsPage = lazy(() =>
  import("./legal/LegalPages.tsx").then((m) => ({ default: m.TermsPage })),
);
const PrivacyPage = lazy(() =>
  import("./legal/LegalPages.tsx").then((m) => ({ default: m.PrivacyPage })),
);

// Dados da API pelo TanStack Query; as páginas pelo React Router (escopo 5.8). A Vercel
// manda qualquer caminho para o index.html.
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
  mutationCache: new MutationCache({
    onError: (error) => {
      if (error instanceof ApiError && error.status === 503) {
        void queryClient.invalidateQueries({ queryKey: SESSION_KEY });
      }
    },
  }),
});
// Nas telas que abrem mostrando cartas, o catálogo (e a cópia guardada da última visita)
// começa a vir junto com o código da tela, sem esperar por ele.
if (
  /^\/(cartas|colecao|decks\/\d+|duelo\/\d+|replays\/\d+|loja\/conversor)\/?$/.test(
    location.pathname,
  )
) {
  void restoreCatalog(queryClient);
  void queryClient.prefetchQuery(catalogQuery);
}
recordPageErrors();
watchInstall(window);

function RouteError(): never {
  throw useRouteError();
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Layout />} errorElement={<RouteError />}>
      <Route index element={<App />} />
      <Route path="cartas" handle={{ title: "Cartas" }} element={<Catalog />} />
      <Route path="jogar" handle={{ title: "Jogar" }} element={<PlayPage />} />
      <Route path="colecao" handle={{ title: "Coleção" }} element={<CollectionPage />} />
      <Route path="loja" handle={{ title: "Loja" }} element={<ShopPage />} />
      <Route
        path="loja/conversor"
        handle={{ title: "Conversor de cartas" }}
        element={<ConverterPage />}
      />
      <Route
        path="desafios"
        handle={{ title: "Missões e desafios" }}
        element={<ChallengesPage />}
      />
      <Route path="personagens" handle={{ title: "Personagens" }} element={<CharactersPage />} />
      <Route path="decks" handle={{ title: "Decks" }} element={<DecksPage />} />
      <Route path="decks/:id" handle={{ title: "Editar deck" }} element={<DeckEditPage />} />
      <Route path="salas" handle={{ title: "Salas" }} element={<RoomsPage />} />
      <Route
        path="salas/:code"
        handle={{ title: (params: Params) => `Sala ${(params.code ?? "").toUpperCase()}` }}
        element={<RoomPage />}
      />
      <Route path="duelo/:id" handle={{ title: "Duelo" }} element={<DuelPage />} />
      <Route path="duelo/:id/replay" handle={{ title: "Replay" }} element={<ReplayPage />} />
      <Route path="entrar" handle={{ title: "Entrar" }} element={<LogInPage />} />
      <Route path="perfil" handle={{ title: "Meu perfil" }} element={<ProfilePage />} />
      <Route path="replays" handle={{ title: "Replays" }} element={<ReplaysPage />} />
      <Route path="conta" element={<Navigate to="/perfil" replace />} />
      <Route path="cadastro" handle={{ title: "Criar conta" }} element={<SignUpPage />} />
      <Route
        path="esqueci-a-senha"
        handle={{ title: "Esqueci a senha" }}
        element={<ForgotPasswordPage />}
      />
      <Route path="nova-senha" handle={{ title: "Senha nova" }} element={<NewPasswordPage />} />
      <Route
        path="verificar-email"
        handle={{ title: "Confirmar e-mail" }}
        element={<VerifyEmailPage />}
      />
      <Route path="admin" handle={{ title: "Admin" }} element={<AdminUsersPage />} />
      <Route
        path="admin/jogadores/:id"
        handle={{ title: "Admin: jogador" }}
        element={<AdminUserPage />}
      />
      <Route
        path="admin/historico"
        handle={{ title: "Admin: histórico" }}
        element={<AdminActionsPage />}
      />
      <Route
        path="admin/reports"
        handle={{ title: "Admin: reports" }}
        element={<AdminReportsPage />}
      />
      <Route
        path="admin/reports/:id"
        handle={{ title: "Admin: report" }}
        element={<AdminReportPage />}
      />
      <Route path="admin/jogo" handle={{ title: "Admin: jogo" }} element={<AdminGamePage />} />
      <Route path="termos" handle={{ title: "Termos de uso" }} element={<TermsPage />} />
      <Route
        path="privacidade"
        handle={{ title: "Política de privacidade" }}
        element={<PrivacyPage />}
      />
      <Route path="*" handle={{ title: "Página não encontrada" }} element={<NotFound />} />
    </Route>,
  ),
);

const root = document.getElementById("root");
if (!root) throw new Error("elemento #root não encontrado no index.html");

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary standalone>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </QueryClientProvider>
  </StrictMode>,
);
