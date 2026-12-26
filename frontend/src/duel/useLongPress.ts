import { useRef } from "react";

const LONG_PRESS_MS = 500;

export function useLongPress(onLongPress: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const cancel = () => window.clearTimeout(timer.current);

  return {
    handlers: {
      onPointerDown: () => {
        held.current = false;
        cancel();
        timer.current = window.setTimeout(() => {
          held.current = true;
          onLongPress();
        }, LONG_PRESS_MS);
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
    wasLongPress: () => {
      const was = held.current;
      held.current = false;
      return was;
    },
  };
}
