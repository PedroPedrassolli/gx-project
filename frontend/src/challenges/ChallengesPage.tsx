import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "../account/session.ts";
import { request } from "../api.ts";
import { LoadError, SignInFirst } from "../PageNotice.tsx";
import { queryKeys } from "../queryKeys.ts";
import { useChallenges } from "./api.ts";

type Mission = {
  id: string;
  name: string;
  goal: string;
  reward: string;
  progress: number;
  target: number;
  done: boolean;
  repeats: boolean;
};

export function ChallengesPage() {
  const session = useSession();
  const user = session.data?.user;
  const [onlyMissing, setOnlyMissing] = useState(false);
  const challenges = useChallenges(Boolean(user));

  const missions = useQuery({
    queryKey: queryKeys.missions,
    queryFn: () => request<{ data: Mission[]; meta: { hint: string } }>("GET", "/api/missions"),
    select: (body) => ({ list: body.data, hint: body.meta.hint }),
    enabled: Boolean(user),
  });

  if (session.isSuccess && !user) {
    return (
      <SignInFirst
        title="Missões e desafios"
        reason="para ver as suas missões e os seus desafios"
      />
    );
  }
  const data = challenges.data;
  const list = data?.challenges.filter((challenge) => !onlyMissing || !challenge.done) ?? [];

  return (
    <main className="page challenges-page">
      <h1>Missões e desafios</h1>
      {missions.isError && (
        <LoadError
          what="as missões"
          error={missions.error}
          onRetry={() => void missions.refetch()}
        />
      )}
      {challenges.isError && (
        <LoadError
          what="os desafios"
          error={challenges.error}
          onRetry={() => void challenges.refetch()}
        />
      )}
      {user && (missions.isPending || challenges.isPending) && (
        <p role="status">Carregando as missões e os desafios…</p>
      )}
      {missions.data && (
        <section aria-labelledby="missions-title">
          <h2 id="missions-title">Missões</h2>
          <ul className="missions">
            {missions.data.list.map((mission) => (
              <li key={mission.id} className={mission.done ? "done" : undefined}>
                <h3>{mission.name}</h3>
                <p>
                  {mission.goal}. {mission.reward}.
                </p>
                <p className="mission-progress">
                  <progress value={mission.progress} max={mission.target} aria-hidden="true" />
                  <span>
                    {mission.done
                      ? mission.repeats
                        ? "Concluída nesta semana; volta na segunda-feira"
                        : "Concluída"
                      : `${mission.progress} de ${mission.target}`}
                  </span>
                </p>
              </li>
            ))}
          </ul>
          <p className="hint">{missions.data.hint}</p>
        </section>
      )}
      {data && (
        <section aria-labelledby="progress-title" className="challenges-panel">
          <div className="challenges-head">
            <h2 id="progress-title">
              Você concluiu {data.done} de {data.total} desafios
            </h2>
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
          <progress value={data.done} max={data.total} aria-labelledby="progress-title" />
          <p className="hint">
            Cada desafio concluído paga 2 DP no fim de todo duelo. Os de vencer só contam quando o
            duelo vai até o fim: desistência e tempo esgotado não valem.
          </p>
          <ol className="challenges">
            {list.map((challenge) => (
              <li
                key={challenge.number}
                value={challenge.number}
                className={challenge.done ? "done" : undefined}
              >
                <div className="challenge-row">
                  <span>{challenge.label}</span>
                  <span className="challenge-state">
                    {challenge.done ? "Concluído" : challenge.possible ? "" : "Em breve"}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
