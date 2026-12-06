import { CardImage } from "../catalog/CardImage.tsx";
import { IMAGE_WIDTHS } from "../catalog/cards.ts";

// A capa do pacote (GXP-133): a carta mais rara dele, inclinada sobre a embalagem, e o
// cadeado no bloqueado. É enfeite: o nome do pacote está no título logo embaixo.
export function PackCover({
  image,
  locked,
  priority,
}: {
  image: number | undefined;
  locked: boolean;
  priority: boolean;
}) {
  return (
    <span className="pack-cover" aria-hidden="true">
      {image !== undefined && (
        <CardImage
          card={{ image }}
          size="m"
          width={IMAGE_WIDTHS.m}
          height={391}
          lazy
          priority={priority}
        />
      )}
      {locked && (
        <svg className="pack-lock" viewBox="0 0 24 24">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      )}
    </span>
  );
}
