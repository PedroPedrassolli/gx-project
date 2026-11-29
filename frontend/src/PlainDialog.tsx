import { useEffect, useRef, type ReactNode } from "react";

export function useModal(open: boolean) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  return dialog;
}

export function PlainDialog(props: {
  id: string;
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useModal(props.open);
  return (
    <dialog
      ref={dialog}
      className="duel-dialog"
      closedby="any"
      aria-labelledby={props.id}
      onClose={props.onClose}
    >
      {props.open && (
        <>
          <header className="duel-dialog-header">
            <h2 id={props.id}>{props.title}</h2>
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
              Fechar
            </button>
          </header>
          {props.children}
        </>
      )}
    </dialog>
  );
}
