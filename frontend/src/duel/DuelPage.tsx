import { useRef, useState } from "react";
import "./duel.css";
import { ApiError } from "../api.ts";
import { Link, useParams } from "react-router";
import { useSession } from "../account/api.ts";
import { useCharacters } from "../characters/api.ts";
import { useMediaQuery } from "../catalog/useMediaQuery.ts";
import { NO_CARDS, NO_PACKS, useCatalog } from "../catalog/api.ts";
import { useCardLanguage } from "../catalog/language.ts";
import { LoadError } from "../LoadError.tsx";
import { PageNotice } from "../PageNotice.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { actionablePlaces } from "./actionable.ts";
import { Board } from "./Board.tsx";
import { CoinToss } from "./CoinToss.tsx";
import { PhaseTrack } from "./PhaseTrack.tsx";
import { commandsByPlace, isCommandPrompt } from "./commands.ts";
import { DuelDetail } from "./DuelDetail.tsx";
import { CardActionsDialog } from "./CardActionsDialog.tsx";
import { CommandsDialog } from "./CommandsDialog.tsx";
import { PromptDialog } from "./PromptDialog.tsx";
import { PlainDialog } from "../PlainDialog.tsx";
import { ChainStack } from "./ChainStack.tsx";
import { DuelLog } from "./DuelLog.tsx";
import { ChainModeButton } from "./ChainModeButton.tsx";
import { withEngineCards } from "./engineCards.ts";
import { shownState, usePlayback } from "./frames.ts";
import { ReportLink } from "../report/ReportLink.tsx";
import { chainReason, describe } from "./log.ts";
import { lastCombat } from "./combatSummary.ts";
import { fieldCards } from "./overlay.ts";
import { lastPlay, opponentMoveThisTurn } from "./lastPlay.ts";
import { combatPreview, saveAttacker, savedAttacker, type Spot } from "./combat.ts";
import { DuelBar } from "./DuelBar.tsx";
import { effectReason } from "./effectReason.ts";
import { cardLabel, type PromptCard } from "./promptParts.ts";
import { opponentShownCodes } from "./announce.ts";
import { ResultDialog } from "./ResultDialog.tsx";
import { EmotePicker } from "./Emotes.tsx";
import { useEmoteBubbles } from "./useEmoteBubbles.ts";
import { lastCoin, lpChanges, useFreshEvents } from "./motion.ts";
import { useMotion, useShortcuts } from "./motionSetting.ts";
import { DuelShortcuts } from "./DuelShortcuts.tsx";
import { promptTitle } from "./PromptPanel.tsx";
import { DuelSettings } from "./DuelSettings.tsx";
import { TurnActions } from "./TurnActions.tsx";
import { TurnBar } from "./TurnBar.tsx";
import { DuelMenu } from "./DuelMenu.tsx";
import { turnBar } from "./turnBar.ts";
import { chosenPlaces, pickIndexAt, picksOne, withPick } from "./fieldPick.ts";
import { zonePick } from "./zonePick.ts";
import { useChainSettings, useDuelActions, useDuelMatch, useTableAnimations } from "./useDuel.ts";

const SIDE_COLUMN_LAYOUT = "(width >= 72rem), (orientation: landscape) and (height < 30rem)";

export function DuelPage() {
  const id = useParams().id ?? "";
  const session = useSession();
  const user = session.data?.user;
  const { match, addEmote } = useDuelMatch(id, user?.id);
  const characters = useCharacters(Boolean(match.data?.character));
  const [motion, setMotion] = useMotion();
  const [shortcuts, setShortcuts] = useShortcuts();
  const playback = usePlayback(match.data, motion);
  const shown = match.data && playback.frame ? shownState(match.data, playback.frame) : match.data;
  const fresh = useFreshEvents(shown?.view.events);
  const page = useRef<HTMLElement>(null);
  useTableAnimations(page, motion, Boolean(match.data), fresh, match.data?.you ?? 0);
  const catalog = useCatalog();
  const [language] = useCardLanguage();
  const [selected, setSelected] = useState<number | null>(null);
  const [acting, setActing] = useState<{ place: string; code: number; seq: number } | null>(null);
  const [allCommandsSeq, setAllCommandsSeq] = useState<number | null>(null);
  const [minimizedSeq, setMinimizedSeq] = useState<number | null>(null);
  const [choice, setChoice] = useState<{ chosen: number[]; seq: number } | null>(null);
  const [more, setMore] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resultClosed, setResultClosed] = useState(false);
  const sideColumn = useMediaQuery(SIDE_COLUMN_LAYOUT);
  const engineCards = match.data?.view.cards;
  const frameCards = playback.frame?.view.cards;
  const cards = withEngineCards(catalog.data?.byCode ?? NO_CARDS, [engineCards, frameCards]);
  const packs = catalog.data?.packNames ?? NO_PACKS;
  const emotes = useEmoteBubbles(match.data?.players ?? []);
  const chainSettings = useChainSettings(id, match.data);
  const { say, giveUp, answer, send } = useDuelActions(id, match, addEmote);
  const [attacker, setAttacker] = useState(() => savedAttacker(id));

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
          <LoadError what="a mesa" query={match} />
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
  const play = lastPlay(state.view.events ?? [], state.you);
  const theirTurn = live && state.view.turn_team !== state.you;
  const move = theirTurn ? opponentMoveThisTurn(state.view.events ?? [], state.you) : null;
  const byPlace = commandsByPlace(prompt);
  const actingNow = acting?.seq === state.seq ? acting : null;
  const chain = state.view.chain ?? [];
  const signature = characters.data?.characters.find(
    (character) => character.id === state.character,
  )?.signature?.image;
  const portraits = signature === undefined ? undefined : new Map([[1 - state.you, signature]]);
  const commandPrompt = Boolean(prompt && isCommandPrompt(prompt));
  const common = {
    you: state.you,
    portraits,
    shown: opponentShownCodes(state.view.sides, state.you, state.view.events),
    extra: state.view.sides
      .find((side) => side.team === state.you)
      ?.extra_cards?.flatMap((card) => (card.code ? [card.code] : [])),
    cards,
    language,
    reason:
      prompt?.type === "select_chain"
        ? chainReason(Number(prompt.hint_timing ?? 0), state.view.events ?? [], chain, {
            you: state.you,
            names,
            cards,
            language,
          })
        : prompt?.type === "select_effectyn"
          ? effectReason(
              cardLabel(prompt as unknown as PromptCard, { you: state.you, cards, language }),
              state.view.phase,
            )
          : undefined,
    chained: chain.length > 0,
    pending: answer.isPending,
    error: answer.error?.message,
    onAnswer: (response: Record<string, unknown>) => {
      if (response.command === "attack") {
        const attackable = (prompt?.attackable as Spot[] | undefined) ?? [];
        const spot = attackable[Number(response.index)] ?? null;
        setAttacker(spot);
        saveAttacker(id, spot);
      }
      send(response);
    },
    combat: (target: Spot) => {
      const at = (place: Spot | null) =>
        place &&
        state.view.sides.find((side) => side.team === place.controller)?.monsters[place.sequence];
      return combatPreview(at(attacker), at(target));
    },
    onCard: setSelected,
  };
  const settings = (
    <DuelSettings
      motion={motion}
      onMotion={setMotion}
      chainMode={chainSettings.chainMode}
      onChainMode={chainSettings.setChainMode}
      selfChain={chainSettings.selfChain}
      onSelfChain={chainSettings.setSelfChain}
      chooseOrder={chainSettings.chooseOrder}
      onChooseOrder={chainSettings.setChooseOrder}
      shortcuts={sideColumn ? { on: shortcuts, onChange: setShortcuts } : undefined}
    />
  );
  const history = (
    <>
      <ChainStack chain={chain} you={state.you} names={names} cards={cards} language={language} />
      <DuelLog
        events={state.view.events ?? []}
        you={state.you}
        names={names}
        cards={cards}
        language={language}
      />
    </>
  );
  const question = prompt && !commandPrompt ? promptTitle(prompt, common) : undefined;
  const bar = turnBar(state, names, {
    title: question,
    offline: Boolean(match.error),
    playback: Boolean(playback.frame),
  });
  const runMain = () => {
    const main = bar.main;
    if (main.kind === "result") setResultClosed(false);
    else if (main.kind === "skip") playback.skip();
    else if (main.kind === "all") setAllCommandsSeq(state.seq);
    else if (main.kind === "respond") setMinimizedSeq(null);
    else if (main.kind === "phase" && !answer.isPending)
      common.onAnswer({ command: main.command.command });
  };
  const chainButton = (short: boolean) =>
    live && (
      <ChainModeButton
        mode={chainSettings.chainMode}
        holding={chainSettings.holding}
        onMode={chainSettings.setChainMode}
        onHold={chainSettings.setHolding}
        short={short}
      />
    );
  const zones = zonePick(prompt);
  const chosen = choice?.seq === state.seq ? choice.chosen : [];
  const choose = (next: number[]) => setChoice({ chosen: next, seq: state.seq });
  const boardProps = {
    view: state.view,
    names,
    sleeves: [0, 1].map((team) => state.players.find((player) => player.team === team)),
    cards,
    language,
    onCard: setSelected,
    onCardAt: (place: string, code: number) => {
      const picked = pickIndexAt(prompt, place);
      if (byPlace.has(place)) setActing({ place, code, seq: state.seq });
      else if (prompt && picked >= 0) {
        choose(withPick(chosen, picked, picksOne(prompt)));
        setMinimizedSeq(null);
      } else if (code) setSelected(code);
    },
    zones,
    onZone: (place: string) => {
      const zone = zones?.free.get(place);
      if (zone && !answer.isPending)
        common.onAnswer({ places: [zone.player, zone.location, zone.sequence] });
    },
    finished: !live,
    combat: live ? lastCombat(state.view.events) : undefined,
    playNote: move
      ? (describe(move.event, { you: state.you, names, cards, language }) ?? undefined)
      : undefined,
    freshPlace: move?.place,
    offline: Boolean(match.error),
    lpChanges: motion === "off" ? undefined : lpChanges(fresh),
    actionable: actionablePlaces(state.view.prompt),
    chosen: chosenPlaces(prompt, chosen),
    emotes,
    portraits,
    chain,
    center: (
      <TurnActions
        state={state}
        names={names}
        pending={answer.isPending}
        error={commandPrompt ? answer.error?.message : undefined}
        onAnswer={common.onAnswer}
        onAllCommands={() => setAllCommandsSeq(state.seq)}
        onRespond={() => setMinimizedSeq(null)}
        onResult={() => setResultClosed(false)}
        onSkip={playback.frame ? playback.skip : undefined}
        title={question}
      />
    ),
  };
  return (
    <main className="page duel-page" ref={page}>
      <h1 className="visually-hidden">Duelo de {names.join(" contra ")}</h1>
      {sideColumn && shortcuts && (
        <DuelShortcuts onMain={runMain} onClose={() => setSelected(null)} />
      )}
      {sideColumn && (
        <DuelBar
          state={state}
          names={names}
          surrendering={giveUp.isPending}
          onSurrender={() => giveUp.mutate()}
          onTimeUp={() => match.refetch()}
          offline={Boolean(match.error)}
          chain={chainButton(false)}
        >
          {!state.character && (
            <EmotePicker
              pending={say.isPending}
              error={say.error?.message}
              onSend={(emote) => say.mutate(emote)}
            />
          )}
        </DuelBar>
      )}
      <Board {...boardProps} track={false} phases={sideColumn} />
      {!sideColumn && (
        <TurnBar
          state={state}
          names={names}
          bar={bar}
          title={question}
          pending={answer.isPending}
          error={(commandPrompt ? answer.error?.message : undefined) ?? say.error?.message}
          chain={chainButton(true)}
          onAnswer={common.onAnswer}
          onAllCommands={() => setAllCommandsSeq(state.seq)}
          onRespond={() => setMinimizedSeq(null)}
          onResult={() => setResultClosed(false)}
          onSkip={playback.frame ? playback.skip : undefined}
          onMore={() => setMore(true)}
          onTimeUp={() => match.refetch()}
        />
      )}
      <CoinToss event={motion === "off" ? undefined : lastCoin(fresh)} names={names} />
      <DuelDetail
        code={selected}
        cards={cards}
        packs={packs}
        field={fieldCards(selected, state.view.sides)}
        language={language}
        lastPlay={
          play && {
            code: play.code,
            who: names[1 - state.you] ?? "Duelista",
            text: describe(play.event, { you: state.you, names, cards, language }) ?? "",
          }
        }
        onCard={setSelected}
        onClose={() => setSelected(null)}
      />
      {sideColumn && (
        <div className="duel-side">
          <PhaseTrack {...boardProps} slot={false} />
          {history}
          <button
            type="button"
            className="secondary duel-settings-open"
            onClick={() => setSettingsOpen(true)}
          >
            Ajustes
          </button>
          <ReportLink label="Reportar problema" />
        </div>
      )}
      {sideColumn && (
        <PlainDialog
          id="settings-title"
          title="Ajustes da mesa"
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        >
          {settings}
        </PlainDialog>
      )}
      {!sideColumn && (
        <DuelMenu
          open={more}
          onClose={() => setMore(false)}
          state={state}
          more={bar.more}
          commands={commandPrompt}
          pending={answer.isPending}
          onAnswer={common.onAnswer}
          onAllCommands={() => setAllCommandsSeq(state.seq)}
          emotes={
            state.character
              ? undefined
              : { pending: say.isPending, onSend: (emote) => say.mutate(emote) }
          }
          surrender={
            live
              ? { surrendering: giveUp.isPending, onSurrender: () => giveUp.mutate() }
              : undefined
          }
        >
          {history}
          {settings}
        </DuelMenu>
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
          chosen={chosen}
          onChoose={choose}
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
