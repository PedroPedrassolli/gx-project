export type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Install = { prompt: InstallPrompt | null; done: boolean };

let current: Install = { prompt: null, done: false };
const listeners = new Set<() => void>();

function update(next: Install) {
  current = next;
  for (const listener of listeners) listener();
}

export function watchInstall(target: EventTarget) {
  target.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    update({ prompt: event as InstallPrompt, done: false });
  });
  target.addEventListener("appinstalled", () => update({ prompt: null, done: true }));
}

export const installState = () => current;

export function onInstallChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function install() {
  const { prompt } = current;
  if (!prompt) return;
  update({ prompt: null, done: false });
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  if (outcome === "accepted") update({ prompt: null, done: true });
}

type Display = {
  matchMedia: (query: string) => { matches: boolean };
  navigator: object;
};

export const runningInstalled = (view: Display) =>
  view.matchMedia("(display-mode: standalone)").matches ||
  ("standalone" in view.navigator && view.navigator.standalone === true);

export const appleDevice = ({ userAgent, maxTouchPoints }: Navigator) =>
  /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
