export const PERSONAL = {
  charactersDeck: "gx-deck-contra-personagens",
  reportDraft: "gx-report-rascunho",
  chainMode: "gx-corrente-do-duelo",
  ownChain: "gx-corrente-propria",
  effectOrder: "gx-ordem-dos-efeitos",
  motion: "gx-animacoes-do-duelo",
};

export const SEEN_STEP = "gx-jogada-vista";

export function forgetPersonalData(storage: Storage, session: Storage) {
  for (const key of Object.values(PERSONAL)) storage.removeItem(key);
  const keys = Array.from({ length: session.length }, (_, index) => session.key(index));
  for (const key of keys) if (key?.startsWith(SEEN_STEP)) session.removeItem(key);
}
