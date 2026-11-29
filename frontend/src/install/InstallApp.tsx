import { useSyncExternalStore } from "react";
import {
  appleDevice,
  install,
  installState,
  onInstallChange,
  runningInstalled,
} from "./install.ts";

export function InstallApp() {
  const { prompt, done } = useSyncExternalStore(onInstallChange, installState);
  if (done || runningInstalled(window)) return null;
  if (prompt) {
    return (
      <div className="install-app">
        <p>Jogue pela tela inicial, como um app, sem a barra do navegador.</p>
        <button type="button" className="secondary" onClick={() => void install()}>
          Instalar o app
        </button>
      </div>
    );
  }
  if (!appleDevice(navigator)) return null;
  return (
    <div className="install-app">
      <p>
        Para jogar pela tela inicial, como um app: toque em Compartilhar <ShareIcon /> e depois em
        Adicionar à Tela de Início.
      </p>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg className="install-share" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3v12M8 7l4-4 4 4M8 10H5v11h14V10h-3" />
    </svg>
  );
}
