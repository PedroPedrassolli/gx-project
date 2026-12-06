import { useRef, useState } from "react";
import { ApiError } from "../api.ts";
import { Link, useParams } from "react-router";
import { useSession } from "../account/session.ts";
import { useMediaQuery } from "../catalog/CardPanel.tsx";
import { NO_CARDS, NO_PACKS, useCatalog } from "../catalog/data.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { LoadError, PageNotice, SignInFirst } from "../PageNotice.tsx";
import { actionablePlaces } from "./actionable.ts";
import { Board } from "./Board.tsx";
import { PhaseTrack } from "./PhaseTrack.tsx";
import { commandsByPlace, isCommandPrompt } from "./commands.ts";
import { DuelDetail } from "./DuelDetail.tsx";
import { CardActionsDialog, CommandsDialog, PromptDialog } from "./DuelDialogs.tsx";
import { PlainDialog } from "../PlainDialog.tsx";
import { ChainStack, DuelLog } from "./DuelSide.tsx";
import { ChainModeButton } from "./ChainModeButton.tsx";
import { withEngineCards } from "./engineCards.ts";
import { shownState, usePlayback } from "./frames.ts";
import { ReportLink } from "../report/ReportButtons.tsx";
import { chainReason } from "./log.ts";
import { DuelBar, ResultDialog } from "./DuelStatus.tsx";
import { EmotePicker, useEmoteBubbles } from "./Emotes.tsx";
import { lpChanges, useFreshEvents, useMotion } from "./motion.ts";
import { promptTitle } from "./PromptPanel.tsx";
import { DuelSettings } from "./DuelSettings.tsx";
import { TurnActions } from "./TurnActions.tsx";
import { useChainSettings, useDuelActions, useDuelMatch, useTableAnimations } from "./useDuel.ts";

const SIDE_COLUMN_LAYOUT = "(width >= 72rem), (orientation: landscape) and (height < 30rem)";

// Mesa de duelo (escopo 4): a mesa vista pelo jogador, a vez de quem é e o detalhe da carta
// escolhida. A mesa nova chega pelo tempo real (duel.updated) ou pela consulta de reserva.
//
// Desde o GXP-99 a mesa cabe na tela e nada fica embaixo dela: a carta que dá para usar
// brilha e, tocada, abre as ações dela num modal; as outras perguntas abrem num modal que dá
// para minimizar; ir de fase e encerrar o turno ficam na faixa das fases.
export function DuelPage() {
  const id = useParams().id ?? "";
  const session = useSession();
  const user = session.data?.user;
  const { match, addEmote } = useDuelMatch(id, user?.id);
  const [motion, setMotion] = useMotion();
  const playback = usePlayback(match.data, motion);
  const shown = match.data && playback.frame ? shownState(match.data, playback.frame) : match.data;
  const fresh = useFreshEvents(shown?.view.events);
  const page = useRef<HTMLElement>(null);
  useTableAnimations(page, motion, Boolean(match.data), fresh, match.data?.you ?? 0);
  const catalog = useCatalog();
  const [language] = useCardLanguage();
  const [selected, setSelected] = useState<number | null>(null);
  // A carta tocada que tem ações, a lista de todas as ações e a pergunta minimizada valem só
  // para a pergunta em que foram abertas (pelo número dela): a próxima começa do zero. E o
  // "Mais" do celular e o resultado.
  const [acting, setActing] = useState<{ place: string; code: number; seq: number } | null>(null);
  const [allCommandsSeq, setAllCommandsSeq] = useState<number | null>(null);
  const [minimizedSeq, setMinimizedSeq] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  const [resultClosed, setResultClosed] = useState(false);
  const sideColumn = useMediaQuery(SIDE_COLUMN_LAYOUT);
  const engineCards = match.data?.view.cards;
  const frameCards = playback.frame?.view.cards;
  const cards = withEngineCards(catalog.data?.byCode ?? NO_CARDS, [engineCards, frameCards]);
  const packs = catalog.data?.packNames ?? NO_PACKS;
  const emotes = useEmoteBubbles(match.data?.players ?? []);
  const chainSettings = useChainSettings(id, match.data);
  const { say, giveUp, answer, send } = useDuelActions(id, match, addEmote);

  if (session.isSuccess && !user) {
    return <SignInFirst title="Duelo" reason="para jogar" />;
  }
  const lost = match.error instanceof ApiError && match.error.status === 404;
  if (match.error && (lost || !match.data)) {
    return (
      <PageNotice title="Duelo">
        {lost ? (
          <>
            <p role="alert">Não achamos este duelo.</p>
            <p>
              <Link to="/salas">Ver as salas</Link>
            </p>
          </>
        ) : (
          <LoadError what="a mesa" error={match.error} onRetry={() => match.refetch()} />
        )}
      </PageNotice>
    );
  }
  if (!match.data) {
    return (
      <PageNotice title="Duelo">
        <p role="status">Carregando a mesa…</p>
      </PageNotice>
    );
  }

  const state = shown ?? match.data;
  const live = state.status === "dueling";
  const names = [0, 1].map(
    (team) => state.players.find((player) => player.team === team)?.nickname ?? "Duelista",
  );
  const prompt = live ? state.view.prompt : undefined;
  const byPlace = commandsByPlace(prompt);
  const actingNow = acting?.seq === state.seq ? acting : null;
  const chain = state.view.chain ?? [];
  const common = {
    you: state.you,
    cards,
    language,
    // O que abriu a janela de corrente (GXP-147).
    reason:
      prompt?.type === "select_chain"
        ? chainReason(Number(prompt.hint_timing ?? 0), state.view.events ?? [], chain, {
            you: state.you,
            names,
            cards,
            language,
          })
        : undefined,
    pending: answer.isPending,
    error: answer.error?.message,
    onAnswer: send,
    onCard: setSelected,
  };
  const side = (
    <>
      <ChainStack chain={chain} you={state.you} names={names} cards={cards} language={language} />
      <DuelLog
        events={state.view.events ?? []}
        you={state.you}
        names={names}
        cards={cards}
        language={language}
      />
      <DuelSettings
        motion={motion}
        onMotion={setMotion}
        chainMode={chainSettings.chainMode}
        onChainMode={chainSettings.setChainMode}
        selfChain={chainSettings.selfChain}
        onSelfChain={chainSettings.setSelfChain}
        chooseOrder={chainSettings.chooseOrder}
        onChooseOrder={chainSettings.setChooseOrder}
      />
      <ReportLink label="Reportar problema" />
    </>
  );
  // A mesa e a faixa das fases usam as mesmas informações: no computador, a faixa vai para
  // a coluna da direita (GXP-135).
  const boardProps = {
    view: state.view,
    names,
    cards,
    language,
    onCard: setSelected,
    onCardAt: (place: string, code: number) => {
      if (byPlace.has(place)) setActing({ place, code, seq: state.seq });
      else setSelected(code);
    },
    finished: !live,
    lpChanges: motion === "off" ? undefined : lpChanges(fresh),
    actionable: actionablePlaces(state.view.prompt),
    emotes,
    chain,
    center: (
      <TurnActions
        state={state}
        names={names}
        pending={answer.isPending}
        error={prompt && isCommandPrompt(prompt) ? answer.error?.message : undefined}
        onAnswer={common.onAnswer}
        onAllCommands={() => setAllCommandsSeq(state.seq)}
        onRespond={() => setMinimizedSeq(null)}
        onResult={() => setResultClosed(false)}
        onSkip={playback.frame ? playback.skip : undefined}
        title={prompt && !isCommandPrompt(prompt) ? promptTitle(prompt, common) : undefined}
      />
    ),
  };
  return (
    <main className="page duel-page" ref={page}>
      <h1 className="visually-hidden">Duelo de {names.join(" contra ")}</h1>
      <DuelBar
        state={state}
        names={names}
        surrendering={giveUp.isPending}
        onSurrender={() => giveUp.mutate()}
        onTimeUp={() => match.refetch()}
        offline={Boolean(match.error)}
        chain={
          live && (
            <ChainModeButton
              mode={chainSettings.chainMode}
              holding={chainSettings.holding}
              onMode={chainSettings.setChainMode}
              onHold={chainSettings.setHolding}
            />
          )
        }
      >
        {/* Contra o computador, não há quem leia as frases. */}
        {!state.character && (
          <EmotePicker
            pending={say.isPending}
            error={say.error?.message}
            onSend={(emote) => say.mutate(emote)}
          />
        )}
        {!sideColumn && (
          <button type="button" className="secondary" onClick={() => setMore(true)}>
            Mais
          </button>
        )}
      </DuelBar>
      <Board {...boardProps} track={!sideColumn} />
      <DuelDetail
        code={selected}
        cards={cards}
        packs={packs}
        language={language}
        onClose={() => setSelected(null)}
      />
      {sideColumn && (
        <div className="duel-side">
          <PhaseTrack {...boardProps} />
          {side}
        </div>
      )}
      {!sideColumn && (
        <PlainDialog id="more-title" title="Duelo" open={more} onClose={() => setMore(false)}>
          <div className="duel-more">{side}</div>
        </PlainDialog>
      )}
      {prompt && !isCommandPrompt(prompt) && (
        <PromptDialog
          key={state.seq}
          {...common}
          prompt={prompt}
          chain={chain}
          names={names}
          minimized={minimizedSeq === state.seq}
          onMinimize={() => setMinimizedSeq(state.seq)}
        />
      )}
      {prompt && isCommandPrompt(prompt) && (
        <>
          <CardActionsDialog
            key={`acoes-${state.seq}`}
            {...common}
            code={actingNow?.code ?? null}
            actions={actingNow ? (byPlace.get(actingNow.place) ?? []) : []}
            onClose={() => setActing(null)}
          />
          <CommandsDialog
            key={`todas-${state.seq}`}
            {...common}
            prompt={prompt}
            open={allCommandsSeq === state.seq}
            onClose={() => setAllCommandsSeq(null)}
          />
        </>
      )}
      {!live && (
        <ResultDialog
          state={state}
          names={names}
          open={!resultClosed}
          onClose={() => setResultClosed(true)}
        />
      )}
    </main>
  );
}
