import type { ComponentProps } from "react";

type Props = ComponentProps<"button"> & { busy: boolean };

export function BusyButton({ busy, disabled, onClick, children, ...rest }: Props) {
  return (
    <button
      {...rest}
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      onClick={(event) => {
        const secondOfDoubleClick = event.detail > 1;
        if (secondOfDoubleClick) event.preventDefault();
        else onClick?.(event);
      }}
    >
      {busy && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
