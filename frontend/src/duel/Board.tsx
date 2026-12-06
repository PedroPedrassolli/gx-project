import { useState } from "react";
import type { Pile, Props } from "./boardTypes.ts";
import { PhaseTrack } from "./PhaseTrack.tsx";
import { PileDialog } from "./PileDialog.tsx";
import { SideArea } from "./SideArea.tsx";

export function Board(props: Props) {
  const { view } = props;
  const [mine, theirs] = view.you === 0 ? view.sides : [view.sides[1], view.sides[0]];
  const [pile, setPile] = useState<Pile | null>(null);
  const track = props.track ?? true;
  return (
    <div className={track ? "board" : "board no-track"}>
      <SideArea {...props} side={theirs} opponent onPile={setPile} />
      {track && <PhaseTrack {...props} />}
      <SideArea {...props} side={mine} onPile={setPile} />
      <PileDialog {...props} pile={pile} onClose={() => setPile(null)} />
    </div>
  );
}
