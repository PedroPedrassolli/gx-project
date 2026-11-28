import { useRef } from "react";
import { CHAIN_MODES, type ChainMode } from "./chainSetting.ts";

// Quanto tempo apertado conta como "segurar".
const HOLD_MS = 400;

type Props = {
  mode: ChainMode;
  holding: boolean;
  onMode: (mode: ChainMode) => void;
  onHold: (holding: boolean) => void;
};

// O modo da corrente na barra do duelo (GXP-145), como o botão do Master Duel: tocar troca
// entre Automático, Sempre e Nunca; segurar vale "Sempre" enquanto o dedo (ou o botão do
// mouse) fica apertado, para parar na próxima janela sem mudar o modo.
export function ChainModeButton(props: Props) {
  const timer = useRef<number | undefined>(undefined);
  // Segurou: o clique que vem ao soltar não troca o modo.
  const held = useRef(false);
  const index = CHAIN_MODES.findIndex(([mode]) => mode === props.mode);
  const next = CHAIN_MODES[(index + 1) % CHAIN_MODES.length]![0];
  const label = props.holding ? "Sempre (segurando)" : CHAIN_MODES[index]![1];

  function press() {
    held.current = false;
    timer.current = window.setTimeout(() => {
      held.current = true;
      props.onHold(true);
    }, HOLD_MS);
  }

  function release() {
    window.clearTimeout(timer.current);
    if (held.current) props.onHold(false);
  }

  return (
    <button
      type="button"
      className={`secondary chain-mode chain-mode-${props.holding ? "always" : props.mode}`}
      onPointerDown={press}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (held.current) held.current = false;
        else props.onMode(next);
      }}
    >
      Corrente: {label}
      <span className="visually-hidden">. Toque para trocar; segure para parar na próxima.</span>
    </button>
  );
}
