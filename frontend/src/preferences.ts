import { useState } from "react";

export function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function savePreference(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function usePreference<T extends string>(
  key: string,
  read: (stored: string | null) => T,
): [T, (value: T) => void] {
  const [value, setValue] = useState(() => read(readPreference(key)));

  function choose(next: T) {
    setValue(next);
    savePreference(key, next);
  }

  return [value, choose];
}
