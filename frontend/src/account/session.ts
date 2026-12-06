import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getSession, request, type User } from "../api.ts";
import { forgetPersonalData } from "../browserData.ts";
import { isPersonalQuery, queryKeys } from "../queryKeys.ts";

// A sessão (quem está logado e o token CSRF) fica guardada pelo TanStack Query: todas as
// telas leem dela, e entrar ou sair manda buscar de novo.
export function useSession() {
  return useQuery({ queryKey: queryKeys.session, queryFn: getSession, staleTime: 5 * 60 * 1000 });
}

function useRefreshSession() {
  const client = useQueryClient();
  return () => {
    client.removeQueries({ predicate: (query) => isPersonalQuery(query.queryKey) });
    return client.invalidateQueries({ queryKey: queryKeys.session });
  };
}

export function useForgetAccount() {
  const refresh = useRefreshSession();
  return () => {
    forgetPersonalData(localStorage, sessionStorage);
    return refresh();
  };
}

export function useLogIn() {
  const refresh = useRefreshSession();
  return useMutation({
    mutationFn: (form: { email: string; password: string }) =>
      request<{ user: User }>("POST", "/api/session", form),
    onSuccess: refresh,
  });
}

type SignUpForm = {
  email: string;
  password: string;
  nickname: string;
  birth_date: string;
  terms_accepted: boolean;
};

export function useSignUp() {
  const refresh = useRefreshSession();
  return useMutation({
    mutationFn: (form: SignUpForm) => request<{ user: User }>("POST", "/api/registrations", form),
    onSuccess: refresh,
  });
}

export function useLogOut() {
  const forget = useForgetAccount();
  return useMutation({ mutationFn: () => request("DELETE", "/api/session"), onSuccess: forget });
}
