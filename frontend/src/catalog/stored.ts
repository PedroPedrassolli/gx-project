const STORE = "gx-dados-v1";

export async function readStored<T>(key: string): Promise<T | undefined> {
  try {
    const response = await (await caches.open(STORE)).match(key);
    return response ? ((await response.json()) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    caches
      .open(STORE)
      .then((cache) => cache.put(key, new Response(JSON.stringify(value))))
      .catch(() => undefined);
  } catch {
    return;
  }
}
