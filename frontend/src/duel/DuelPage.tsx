import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, request } from "../api.ts";
import { Link, useParams } from "react-router";
import { SESSION_KEY, useSession } from "../account/session.ts";
import { useMediaQuery } from "../catalog/CardPanel.tsx";
import { NO_CARDS, NO_PACKS, useCatalog } from "../catalog/data.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { LoadError, PageNotice, SignInFirst } from "../PageNotice.tsx";
import { usePageTitle } from "../pageTitle.ts";
import { useRealtime } from "../realtime/useRealtime.ts";
import { matchKey, respond, surrender, useMatch, type MatchState } from "./api.ts";
import { actionablePlaces } from "./actionable.ts";
import { Board, PhaseTrack } from "./Board.tsx";
import { commandsByPlace, isCommandPrompt, phaseCommands } from "./commands.ts";
import { DuelDetail } from "./DuelDetail.tsx";
import { CardActionsDialog, CommandsDialog, PromptDialog } from "./DuelDialogs.tsx";
import { PlainDialog } from "../PlainDialog.tsx";
import { ChainStack, DuelLog } from "./DuelSide.tsx";
import { ChainModeButton } from "./ChainModeButton.tsx";
import {
  CHAIN_MODES,
  useChainMode,
  useChooseOrder,
  useSelfChain,
  type ChainMode,
} from "./chainSetting.ts";
import { withEngineCards } from "./engineCards.ts";
import { shownState, usePlayback } from "./frames.ts";
import { useDuelReportInfo } from "./reportInfo.ts";
import { ReportLink } from "../report/ReportButtons.tsx";
import { chainReason } from "./log.ts";
import { DuelBar, ResultDialog } from "./DuelStatus.tsx";
import { EmotePicker, useEmoteBubbles } from "./Emotes.tsx";
import { withEmote, type EmotePlayer } from "./emotes.ts";
import {
  DURATION,
  lastId,
  lpChanges,
  MOTIONS,
  play,
  useFreshEvents,
  useMotion,
  type Motion,
} from "./motion.ts";
import { promptTitle } from "./PromptPanel.tsx";

const SIDE_COLUMN_LAYOUT = "(width >= 72rem), (orientation: landscape) and (height < 30rem)";

// Mesa de duelo (escopo 4): a mesa vista pelo jogador, a vez de quem é e o detalhe da carta
// escolhida. A mesa nova chega pelo tempo real (duel.updated) ou pela consulta de reserva.
//
// Desde o GXP-99 a mesa cabe na tela e nada fica embaixo dela: a carta que dá para usar
// brilha e, tocada, abre as ações dela num modal; as outras perguntas abrem num modal que dá
// para minimizar; ir de fase e encerrar o turno ficam na faixa das fases.
export function DuelPage() {
  const id = useParams().id ?? "";
  usePageTitle("Duelo");
  const session = useSession();
  const user = session.data?.user;
  const client = useQueryClient();
  // A frase (GXP-83) entra na mesa guardada: a de quem mandou volta na resposta, a do outro
  // chega pelo tempo real (ou na próxima consulta).
  const addEmote = (emote: Required<EmotePlayer>) =>
    client.setQueryData(
      matchKey(id),
      (old: MatchState | undefined) => old && withEmote(old, emote),
    );
  const mode = useRealtime(user?.id, (event, data) => {
    if (event === "duel.updated" && String((data as MatchState).id) === id) {
      client.setQueryData(matchKey(id), data);
    }
    if (event === "duel.emote" && String((data as { id: number }).id) === id) {
      addEmote(data as Required<EmotePlayer>);
    }
  });
  const match = useMatch(id, mode, Boolean(user));
  useDuelReportInfo(match.data);
  // A sessão diz se há duelo em andamento (o aviso de volta à mesa): ela muda quando o duelo
  // começa e quando acaba.
  const status = match.data?.status;
  useEffect(() => {
    if (status) void client.invalidateQueries({ queryKey: SESSION_KEY });
  }, [client, status]);
  const [motion, setMotion] = useMotion();
  const playback = usePlayback(match.data, motion);
  const shown = match.data && playback.frame ? shownState(match.data, playback.frame) : match.data;
  const fresh = useFreshEvents(shown?.view.events);
  const page = useRef<HTMLElement>(null);
  // As animações de entrada (CSS, pelo data-motion) só valem a partir do quadro seguinte ao
  // da primeira mesa: ao abrir a página, as cartas aparecem paradas.
  const hasData = Boolean(match.data);
  useEffect(() => {
    const main = page.current;
    if (!main) return;
    const frame = requestAnimationFrame(() => (main.dataset.motion = motion));
    return () => cancelAnimationFrame(frame);
  }, [motion, hasData]);
  const played = useRef(0);
  const you = match.data?.you ?? 0;
  useEffect(() => {
    const latest = lastId(fresh);
    if (!page.current || latest <= played.current) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const news = fresh.filter((event) => event.id > played.current);
    if (motion !== "off" && !still) play(page.current, news, you, DURATION[motion]);
    played.current = latest;
  }, [fresh, motion, you]);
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
  const cards = useMemo(
    () => withEngineCards(catalog.data?.byCode ?? NO_CARDS, [engineCards, frameCards]),
    [catalog.data, engineCards, frameCards],
  );
  const packs = catalog.data?.packNames ?? NO_PACKS;
  const emotes = useEmoteBubbles(match.data?.players ?? []);
  // O modo da corrente (GXP-145), o encadear nos próprios efeitos (GXP-146) e a ordem dos
  // efeitos que ativam juntos (GXP-148): o navegador guarda; quando a mesa diz outra coisa
  // (duelo novo, ou a escolha mudou), manda a do navegador. Segurando o botão da corrente,
  // vale "Sempre".
  const [chainMode, setChainMode] = useChainMode();
  const [selfChain, setSelfChain] = useSelfChain();
  const [chooseOrder, setChooseOrder] = useChooseOrder();
  const [holding, setHolding] = useState(false);
  const wanted: ChainMode = holding ? "always" : chainMode;
  const { mutate: saveChain, isPending: savingChain } = useMutation({
    mutationFn: (value: { chain_mode: ChainMode; self_chain: boolean; choose_order: boolean }) =>
      request("POST", `/api/matches/${id}/settings`, value),
    onSuccess: (_, value) =>
      client.setQueryData(matchKey(id), (old: MatchState | undefined) =>
        old ? { ...old, ...value } : old,
      ),
  });
  const server = match.data;
  const dueling = server?.status === "dueling";
  useEffect(() => {
    if (!dueling || server?.chain_mode === undefined || savingChain) return;
    const differs =
      server.chain_mode !== wanted ||
      server.self_chain !== selfChain ||
      server.choose_order !== chooseOrder;
    if (differs)
      saveChain({ chain_mode: wanted, self_chain: selfChain, choose_order: chooseOrder });
  }, [dueling, server, wanted, selfChain, chooseOrder, savingChain, saveChain]);
  const say = useMutation({
    mutationFn: async (emote: string) =>
      (
        await request<{ data: Required<EmotePlayer> }>("POST", `/api/matches/${id}/emotes`, {
          emote,
        })
      ).data,
    onSuccess: addEmote,
  });
  const giveUp = useMutation({
    mutationFn: () => surrender(id),
    onSuccess: (data) => client.setQueryData(matchKey(id), data),
  });
  // A mesa nova volta na própria resposta. Se a mesa mudou antes (409), busca de novo.
  const answerKey = ["resposta", id];
  const answer = useMutation({
    mutationKey: answerKey,
    mutationFn: (response: Record<string, unknown>) => respond(id, match.data?.seq ?? 0, response),
    onSuccess: (data) => client.setQueryData(matchKey(id), data),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) match.refetch();
    },
  });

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
    onAnswer: (response: Record<string, unknown>) => {
      if (client.isMutating({ mutationKey: answerKey }) === 0) answer.mutate(response);
    },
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
        chainMode={chainMode}
        onChainMode={setChainMode}
        selfChain={selfChain}
        onSelfChain={setSelfChain}
        chooseOrder={chooseOrder}
        onChooseOrder={setChooseOrder}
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
              mode={chainMode}
              holding={holding}
              onMode={setChainMode}
              onHold={setHolding}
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

// O que fazer agora, na faixa das fases: na sua vez de agir, ir de fase, encerrar o turno e
// a lista de todas as ações; com uma pergunta minimizada, "Responder"; no fim, "Ver o
// resultado"; senão, de quem é a vez. A linha tem sempre a mesma altura: a mesa não pula.
function TurnActions(props: {
  state: MatchState;
  names: string[];
  pending: boolean;
  error?: string;
  title?: string;
  onAnswer: (response: Record<string, unknown>) => void;
  onAllCommands: () => void;
  onRespond: () => void;
  onResult: () => void;
  onSkip?: () => void;
}) {
  const { state } = props;
  const prompt = state.status === "dueling" ? state.view.prompt : undefined;
  let content;
  if (state.status === "finished") {
    content = (
      <button type="button" className="cta" onClick={props.onResult}>
        Ver o resultado
      </button>
    );
  } else if (prompt && isCommandPrompt(prompt)) {
    content = (
      <>
        {phaseCommands(prompt).map((item) => (
          <button
            key={item.command}
            type="button"
            className={item.command === "end" ? "secondary" : "cta"}
            disabled={props.pending}
            onClick={() => props.onAnswer({ command: item.command })}
          >
            {item.label}
          </button>
        ))}
        <button type="button" className="secondary" onClick={props.onAllCommands}>
          Todas as ações
        </button>
      </>
    );
  } else if (prompt && props.title) {
    content = (
      <button type="button" className="cta" onClick={props.onRespond}>
        Responder: {props.title}
      </button>
    );
  } else {
    const waiting = state.view.waiting_for ?? state.view.turn_team;
    content = (
      <>
        <span className="turn-waiting">Esperando {props.names[waiting]}…</span>
        {props.onSkip && (
          <button
            type="button"
            className="secondary"
            aria-label={`Pular a jogada de ${props.names[waiting]}`}
            onClick={props.onSkip}
          >
            Pular
          </button>
        )}
      </>
    );
  }
  return (
    <div className="turn-actions">
      {content}
      {props.error && (
        <p role="alert" className="form-error duel-error">
          {props.error}
        </p>
      )}
    </div>
  );
}

// As configurações da mesa, embaixo do histórico: a velocidade das animações e a pergunta
// da corrente. Rótulos à esquerda, escolhas à direita, alinhados.
function DuelSettings(props: {
  motion: Motion;
  onMotion: (value: Motion) => void;
  chainMode: ChainMode;
  onChainMode: (value: ChainMode) => void;
  selfChain: boolean;
  onSelfChain: (value: boolean) => void;
  chooseOrder: boolean;
  onChooseOrder: (value: boolean) => void;
}) {
  return (
    <div className="duel-settings">
      <label htmlFor="duel-motion">Animações</label>
      <select
        id="duel-motion"
        value={props.motion}
        onChange={(event) => props.onMotion(event.target.value as Motion)}
      >
        {MOTIONS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <label htmlFor="duel-chain">Perguntar na corrente</label>
      <select
        id="duel-chain"
        value={props.chainMode}
        onChange={(event) => props.onChainMode(event.target.value as ChainMode)}
      >
        {CHAIN_MODES.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <label htmlFor="duel-self-chain">Encadear nos meus efeitos</label>
      <select
        id="duel-self-chain"
        value={props.selfChain ? "ask" : "skip"}
        onChange={(event) => props.onSelfChain(event.target.value === "ask")}
      >
        <option value="skip">Não perguntar</option>
        <option value="ask">Perguntar</option>
      </select>
      <label htmlFor="duel-order">Ordem dos efeitos simultâneos</label>
      <select
        id="duel-order"
        value={props.chooseOrder ? "choose" : "auto"}
        onChange={(event) => props.onChooseOrder(event.target.value === "choose")}
      >
        <option value="auto">Automática</option>
        <option value="choose">Eu escolho</option>
      </select>
    </div>
  );
}
