import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appleDevice,
  install,
  installState,
  onInstallChange,
  runningInstalled,
  watchInstall,
  type InstallPrompt,
} from "./install.ts";

function promptEvent(outcome: "accepted" | "dismissed") {
  const asked: string[] = [];
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: async () => asked.push("prompt"),
    userChoice: Promise.resolve({ outcome }),
  }) as InstallPrompt;
  return { event, asked };
}

test("guarda o pedido de instalação, segura o aviso do navegador e usa o pedido uma vez só", async () => {
  const target = new EventTarget();
  watchInstall(target);
  let changes = 0;
  const stop = onInstallChange(() => changes++);

  const dismissed = promptEvent("dismissed");
  target.dispatchEvent(dismissed.event);
  assert.equal(dismissed.event.defaultPrevented, true);
  assert.equal(installState().prompt, dismissed.event);

  await install();
  assert.deepEqual(dismissed.asked, ["prompt"]);
  assert.deepEqual(installState(), { prompt: null, done: false });
  await install();
  assert.deepEqual(dismissed.asked, ["prompt"]);

  const accepted = promptEvent("accepted");
  target.dispatchEvent(accepted.event);
  await install();
  assert.deepEqual(installState(), { prompt: null, done: true });

  target.dispatchEvent(promptEvent("accepted").event);
  target.dispatchEvent(new Event("appinstalled"));
  assert.deepEqual(installState(), { prompt: null, done: true });
  stop();
  assert.equal(changes, 7);
});

test("instalado é a tela sem a barra do navegador, ou o modo do iPhone", () => {
  const view = (standalone: boolean, apple?: boolean) => ({
    matchMedia: (query: string) => ({
      matches: standalone && query === "(display-mode: standalone)",
    }),
    navigator: { standalone: apple },
  });
  assert.equal(runningInstalled(view(true)), true);
  assert.equal(runningInstalled(view(false, true)), true);
  assert.equal(runningInstalled(view(false, false)), false);
  assert.equal(runningInstalled(view(false)), false);
});

test("iPhone, iPad e o iPad que se diz Mac recebem a instrução; o Mac de verdade não", () => {
  const device = (userAgent: string, maxTouchPoints = 0) =>
    ({ userAgent, maxTouchPoints }) as Navigator;
  assert.equal(appleDevice(device("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")), true);
  assert.equal(appleDevice(device("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")), true);
  assert.equal(appleDevice(device("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)), true);
  assert.equal(appleDevice(device("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")), false);
  assert.equal(appleDevice(device("Mozilla/5.0 (Linux; Android 15; Pixel 9)", 5)), false);
});
