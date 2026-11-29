import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import type { CardDetail, Language } from "./cards.ts";
import { useCardDetail, useCatalog } from "./data.ts";
import { Detail } from "./parts.tsx";
import { ReportLink } from "../report/ReportButtons.tsx";

// Tela larga o bastante para o detalhe ficar ao lado da lista.
export const WIDE = "(width >= 60rem)";

// A media query como valor do React, que muda quando a tela muda.
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => matchMedia(query).matches,
  );
}

type Props = {
  cardId: number;
  card?: CardDetail; // a carta que não está no catálogo (uma ficha do duelo), já com o texto
  language: Language;
  onLanguage?: (language: Language) => void;
  packs: Map<number, string>;
  wide: boolean;
  onClose: () => void;
  className?: string;
  children?: ReactNode; // o que a página põe embaixo do detalhe (no Deck Edit, os botões do deck)
};

// O detalhe da carta escolhida, igual em todas as páginas. Na tela larga, um painel que a
// página põe ao lado da lista; no celular, um diálogo por cima de tudo, que fecha e devolve
// o lugar na lista. A carta aparece na hora com o que o catálogo já tem (nome, imagem e
// números); só o texto espera o detalhe chegar (GXP-107).
export function CardPanel(props: Props) {
  const detail = useCardDetail(props.cardId);
  const summary = useCatalog().data?.byId.get(props.cardId);
  const card = props.card ?? detail.data ?? summary;
  const pending = props.card || detail.data ? undefined : detail.isError ? "failed" : "loading";
  const body = card ? (
    <Detail
      card={card}
      pending={pending}
      language={props.language}
      packs={props.packs}
      onLanguage={props.onLanguage}
    />
  ) : (
    <h2 id="detail-title">{detail.isError ? "Carta não encontrada." : "Carregando a carta…"}</h2>
  );
  const report = card && props.cardId > 0 && (
    <ReportLink
      label="Reportar problema nesta carta"
      report={{ card: { id: props.cardId, name: card.name } }}
    />
  );
  if (!props.wide) {
    return (
      <CardDialog onClose={props.onClose} footer={props.children}>
        {body}
        {report}
      </CardDialog>
    );
  }
  return (
    <section
      className={["card-detail", props.className].filter(Boolean).join(" ")}
      aria-labelledby="detail-title"
    >
      {body}
      {report}
      {props.children}
    </section>
  );
}

// O <dialog> nativo cuida do foco, do Esc e do fundo; clicar fora fecha onde o closedby existe.
// O rodapé (o que a página pôs e o "Fechar") fica preso embaixo, à vista com o texto comprido.
function CardDialog(props: { onClose: () => void; footer?: ReactNode; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="card-dialog"
      closedby="any"
      aria-labelledby="detail-title"
      onClose={props.onClose}
    >
      {props.children}
      <div className="dialog-footer">
        {props.footer}
        <form method="dialog">
          <button type="submit" autoFocus>
            Fechar
          </button>
        </form>
      </div>
    </dialog>
  );
}
