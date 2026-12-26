import { useState } from "react";
import { useSession } from "../account/api.ts";
import { formatNumber } from "../format.ts";
import { LoadError } from "../LoadError.tsx";
import { SignInFirst } from "../SignInFirst.tsx";
import { useChallenges, useDailyMissions, useMissions, type Challenges } from "./api.ts";
import { ChallengeList } from "./ChallengeList.tsx";
import { MissionRow } from "./MissionRow.tsx";
import { MissionSection } from "./MissionSection.tsx";

export function ChallengesPage() {
  const session = useSession();
  const user = session.data?.user;
  const [onlyMissing, setOnlyMissing] = useState(false);
  const challenges = useChallenges(Boolean(user));
  const missions = useMissions(Boolean(user));
  const daily = useDailyMissions(Boolean(user));
  const loading = daily.isPending || missions.isPending || challenges.isPending;

  if (session.isSuccess && !user) {
    return (
      <SignInFirst
        title="Missões e desafios"
        reason="para ver as suas missões e os seus desafios"
      />
    );
  }
  const data = challenges.data;
  const eraMissions = missions.data?.list.filter((mission) => mission.eras) ?? [];
  const shown = (list: Challenges) =>
    list.challenges.filter((challenge) => !onlyMissing || !challenge.done);

  return (
    <main className="page challenges-page">
      <header className="challenges-top">
        <h1>Missões e desafios</h1>
        {!loading && data && (
          <p className="challenges-total">
            <span>
              <strong>{formatNumber(data.done)}</strong> de {formatNumber(data.total)} desafios
              concluídos
            </span>
            <progress value={data.done} max={data.total} aria-hidden="true" />
          </p>
        )}
      </header>
      <LoadError what="as missões de hoje" query={daily} />
      <LoadError what="as missões" query={missions} />
      <LoadError what="os desafios" query={challenges} />
      {user && loading && <p role="status">Carregando as missões e os desafios…</p>}
      {!loading && daily.data && (
        <section aria-labelledby="daily-title">
          <h2 id="daily-title">Missões de hoje</h2>
          <ul className="missions">
            {daily.data.list.map((mission) => (
              <MissionRow
                key={mission.id}
                id={mission.id}
                name={mission.name}
                detail={
                  <span className={`difficulty difficulty-${mission.difficulty}`}>
                    {mission.difficulty_label}
                  </span>
                }
                progress={mission.progress}
                target={mission.target}
                done={mission.done}
                doneText="Concluída"
                prize={`+${formatNumber(mission.dp)} DP`}
              />
            ))}
          </ul>
          <p className="hint">{daily.data.hint}</p>
        </section>
      )}
      {!loading && eraMissions.length > 0 && (
        <MissionSection
          id="era-missions-title"
          title="Fora de época"
          missions={eraMissions}
          hint="A época do deck é a da carta mais nova dele, no Main ou no Extra."
        />
      )}
      {!loading && missions.data && (
        <MissionSection
          id="missions-title"
          title="Missões"
          missions={missions.data.list.filter((mission) => !mission.eras)}
          hint={missions.data.hint}
        />
      )}
      {!loading && data && (
        <section aria-labelledby="progress-title" className="challenges-panel">
          <div className="challenges-head">
            <h2 id="progress-title">Desafios</h2>
            <p className="choice">
              <input
                id="only-missing"
                type="checkbox"
                checked={onlyMissing}
                onChange={(event) => setOnlyMissing(event.target.checked)}
              />
              <label htmlFor="only-missing">Só os que faltam</label>
            </p>
          </div>
          <p className="hint">
            Cada desafio concluído paga 2 DP no fim de todo duelo. Os de vencer só contam quando o
            duelo vai até o fim: desistência e tempo esgotado não valem.
          </p>
          <h3>
            Das épocas novas{" "}
            <span className="hint">
              {data.eras.done} de {data.eras.total}
            </span>
          </h3>
          <ChallengeList challenges={shown(data.eras)} />
          <h3>Do começo</h3>
          <ChallengeList challenges={shown(data)} />
        </section>
      )}
    </main>
  );
}
