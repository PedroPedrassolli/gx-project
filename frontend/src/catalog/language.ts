import type { Language } from "./cards.ts";
import { readPreference, usePreference } from "../preferences.ts";

const KEY = "gx-idioma-das-cartas";

function languageFrom(stored: string | null): Language {
  return stored === "en" ? "en" : "pt";
}

export function savedCardLanguage(): Language {
  return languageFrom(readPreference(KEY));
}

export function useCardLanguage(): [Language, (value: Language) => void] {
  return usePreference(KEY, languageFrom);
}
