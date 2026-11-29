import type { Avatar } from "../api.ts";
import { imageUrl } from "../catalog/cards.ts";

const DORMS = ["red", "yellow", "blue"];

export function AvatarBadge(props: { nickname: string; avatar?: Avatar | null }) {
  const { avatar } = props;
  if (avatar?.image) {
    return (
      <img
        className="avatar-initial avatar-card"
        src={imageUrl(avatar.image, "p")}
        alt=""
        width={112}
        height={163}
      />
    );
  }
  const dorm = avatar && DORMS.includes(avatar.key) ? ` avatar-${avatar.key}` : "";
  return (
    <span className={`avatar-initial${dorm}`} aria-hidden="true">
      {props.nickname.slice(0, 1).toUpperCase()}
    </span>
  );
}
