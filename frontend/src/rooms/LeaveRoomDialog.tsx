import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useSession } from "../account/session.ts";

export function LeaveRoomDialog(props: {
  then: string;
  confirm: string;
  pending?: boolean;
  error?: Error | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const session = useSession().data;
  const room = session?.room;
  const duel = session?.duel;
  const close = () => dialog.current?.close();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="duel-dialog deck-dialog"
      closedby="any"
      aria-labelledby="leave-room-title"
      aria-describedby="leave-room-text"
      onClose={props.onClose}
    >
      {duel ? (
        <>
          <h2 id="leave-room-title">Você está num duelo</h2>
          <p id="leave-room-text">Termine o duelo ou desista dele antes de {props.then}.</p>
          <p className="actions">
            <Link className="cta" to={`/duelo/${duel.match_id}`}>
              Voltar para a mesa
            </Link>
            <button type="button" className="secondary" onClick={close}>
              Cancelar
            </button>
          </p>
        </>
      ) : (
        <>
          <h2 id="leave-room-title">
            {room ? `Você já está na sala ${room.code}` : "Você já está numa sala"}
          </h2>
          <p id="leave-room-text">
            {room?.owner
              ? `Apagar essa sala e ${props.then}? Quem estiver nela volta para a lista de salas.`
              : `Sair dela e ${props.then}?`}
          </p>
          <p className="actions">
            <button
              type="button"
              className="cta"
              disabled={props.pending}
              onClick={props.onConfirm}
            >
              {room?.owner ? "Apagar" : "Sair"} e {props.confirm}
            </button>
            {room && (
              <Link className="cta secondary" to={`/salas/${room.code}`}>
                Voltar para a sala
              </Link>
            )}
            <button type="button" className="secondary" onClick={close}>
              Cancelar
            </button>
          </p>
          {props.error && (
            <p role="alert" className="form-error">
              {props.error.message}
            </p>
          )}
        </>
      )}
    </dialog>
  );
}
