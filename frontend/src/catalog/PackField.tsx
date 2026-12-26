import { groupByEra } from "../eras/eras.ts";
import type { Pack } from "./api.ts";

type Props = {
  packs: Pack[];
  value: string;
  onChange: (value: string) => void;
};

export function PackField({ packs, value, onChange }: Props) {
  return (
    <div className="field">
      <label htmlFor="pack">Pacote</label>
      <select id="pack" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Todos</option>
        {groupByEra(packs).map(({ id, name, items }) => (
          <optgroup key={id} label={name}>
            {items.map((pack) => (
              <option key={pack.id} value={pack.id}>
                {pack.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
