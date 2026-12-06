import { Link } from "react-router";
import { AvatarBadge } from "../account/AvatarBadge.tsx";
import type { RoomSummary } from "./api.ts";
import { decisionChip, duelChip } from "./times.ts";

export function RoomCard({ room }: { room: RoomSummary }) {
  return (
    <li className="room-card">
      <AvatarBadge nickname={room.owner} avatar={room.owner_avatar} />
      <h3>
        <Link to={`/salas/${room.code}`}>Sala de {room.owner}</Link>
      </h3>
      <span className="room-seats">
        {room.players} de {room.seats}
      </span>
      <ul className="room-chips" aria-label="Regras">
        <li>{room.banlist ? "Banlist do jogo" : "Sem banlist"}</li>
        <li>{room.destiny_draw ? "Com Destiny Draw" : "Sem Destiny Draw"}</li>
        <li>{decisionChip(room.decision_seconds)}</li>
        <li>{duelChip(room.duel_minutes)}</li>
      </ul>
    </li>
  );
}
