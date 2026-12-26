import { StrictMode } from "react";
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
import { Layout } from "./Layout.tsx";
import { lazyPage } from "./lazyPage.ts";
import { NotFound } from "./NotFound.tsx";
import { catalogQuery, restoreCatalog } from "./catalog/api.ts";
import { ApiError } from "./api.ts";
import { recordPageErrors } from "./report/collect.ts";
import { watchInstall } from "./install/install.ts";
import { ErrorBoundary } from "./report/ErrorBoundary.tsx";
import "@fontsource-variable/hanken-grotesk/wght.css";
import "@fontsource-variable/sora/wght.css";
import "@fontsource/marcellus-sc/latin-400.css";
import "./styles.css";
import { queryKeys } from "./queryKeys.ts";

const Catalog = lazyPage(() => import("./catalog/Catalog.tsx"), "Catalog");
const PlayPage = lazyPage(() => import("./play/PlayPage.tsx"), "PlayPage");
const CollectionPage = lazyPage(() => import("./collection/CollectionPage.tsx"), "CollectionPage");
const PacksPage = lazyPage(() => import("./collection/PacksPage.tsx"), "PacksPage");
const ChallengesPage = lazyPage(() => import("./challenges/ChallengesPage.tsx"), "ChallengesPage");
const CharactersPage = lazyPage(() => import("./characters/CharactersPage.tsx"), "CharactersPage");
const ShopPage = lazyPage(() => import("./shop/ShopPage.tsx"), "ShopPage");
const ConverterPage = lazyPage(() => import("./shop/ConverterPage.tsx"), "ConverterPage");
const DecksPage = lazyPage(() => import("./decks/DecksPage.tsx"), "DecksPage");
const DeckEditPage = lazyPage(() => import("./decks/DeckEditPage.tsx"), "DeckEditPage");
const LogInPage = lazyPage(() => import("./account/LogInPage.tsx"), "LogInPage");
const SignUpPage = lazyPage(() => import("./account/SignUpPage.tsx"), "SignUpPage");
const ReplaysPage = lazyPage(() => import("./duel/ReplaysPage.tsx"), "ReplaysPage");
const ProfilePage = lazyPage(() => import("./account/ProfilePage.tsx"), "ProfilePage");
const ForgotPasswordPage = lazyPage(
  () => import("./account/ForgotPasswordPage.tsx"),
  "ForgotPasswordPage",
);
const NewPasswordPage = lazyPage(() => import("./account/NewPasswordPage.tsx"), "NewPasswordPage");
const VerifyEmailPage = lazyPage(() => import("./account/VerifyEmailPage.tsx"), "VerifyEmailPage");
const RoomsPage = lazyPage(() => import("./rooms/RoomsPage.tsx"), "RoomsPage");
const RoomPage = lazyPage(() => import("./rooms/RoomPage.tsx"), "RoomPage");
const DuelPage = lazyPage(() => import("./duel/DuelPage.tsx"), "DuelPage");
const ReplayPage = lazyPage(() => import("./duel/ReplayPage.tsx"), "ReplayPage");
const AdminUsersPage = lazyPage(() => import("./admin/AdminUsersPage.tsx"), "AdminUsersPage");
const AdminUserPage = lazyPage(() => import("./admin/AdminUserPage.tsx"), "AdminUserPage");
const AdminGamePage = lazyPage(() => import("./admin/AdminGamePage.tsx"), "AdminGamePage");
const AdminReportsPage = lazyPage(() => import("./admin/AdminReportsPage.tsx"), "AdminReportsPage");
const AdminReportPage = lazyPage(() => import("./admin/AdminReportPage.tsx"), "AdminReportPage");
const AdminActionsPage = lazyPage(() => import("./admin/AdminActionsPage.tsx"), "AdminActionsPage");
const AdminVitalsPage = lazyPage(() => import("./admin/AdminVitalsPage.tsx"), "AdminVitalsPage");
const TermsPage = lazyPage(() => import("./legal/TermsPage.tsx"), "TermsPage");
const PrivacyPage = lazyPage(() => import("./legal/PrivacyPage.tsx"), "PrivacyPage");

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
  mutationCache: new MutationCache({
    onError: (error) => {
      if (error instanceof ApiError && error.status === 503) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.session });
      }
    },
  }),
});
if (
  /^\/(cartas|colecao(\/pacotes)?|decks\/\d+|duelo\/\d+|replays\/\d+|loja\/conversor)\/?$/.test(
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
      <Route
        path="colecao/pacotes"
        handle={{ title: "Coleção por pacote" }}
        element={<PacksPage />}
      />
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
      <Route
        path="admin/desempenho"
        handle={{ title: "Admin: desempenho" }}
        element={<AdminVitalsPage />}
      />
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

const landing = router.state.matches;
import("./vitals.ts")
  .then(({ watchVitals }) => watchVitals(landing, router))
  .catch(() => undefined);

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
