import { useLayoutEffect, useRef } from "react";
import type { byGroup } from "./api.ts";

type Props = {
  groups: ReturnType<typeof byGroup>;
  shown: string;
  next: string | undefined;
  onChange: (group: string) => void;
};

export function GroupTabs({ groups, shown, next, onChange }: Props) {
  const tabs = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const list = tabs.current?.getBoundingClientRect();
    const chosen = tabs.current?.querySelector("[aria-pressed='true']")?.getBoundingClientRect();
    if (!list || !chosen) return;
    const toCenter = chosen.left + chosen.width / 2 - (list.left + list.width / 2);
    tabs.current?.scrollBy({ left: toCenter });
  }, [shown]);

  return (
    <div ref={tabs} className="group-tabs" role="group" aria-label="Grupos de personagens">
      {groups.map((group) => {
        const beaten = group.characters.filter((item) => item.status === "beaten").length;
        const count = `${beaten} de ${group.characters.length}`;
        const hasNext = group.id === next;
        return (
          <button
            key={group.id}
            type="button"
            className={hasNext ? "has-next" : undefined}
            aria-pressed={group.id === shown}
            aria-label={`${group.short} ${count} vencidos${hasNext ? ", com o próximo desafio" : ""}`}
            onClick={() => onChange(group.id)}
          >
            <span className="group-tab-name">{group.short}</span>{" "}
            <span className="group-tab-count">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
