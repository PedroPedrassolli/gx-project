import { useEffect, useState } from "react";
import { IMAGE_WIDTHS, imageUrl, type CardSummary } from "./cards.ts";

const RETRIES = [800, 2500];

type Props = {
  card: Pick<CardSummary, "image"> | undefined;
  size: "p" | "m";
  width: number;
  height: number;
  alt?: string;
  className?: string;
  lazy?: boolean;
  priority?: boolean;
  zoom?: boolean;
  ifMissing?: "face" | "nothing";
  nameIfMissing?: string;
};

export function CardImage(props: Props) {
  const { card, size } = props;
  const src = card?.image === undefined ? undefined : imageUrl(card.image, size);
  const [attempt, setAttempt] = useState({ src, failures: 0, recovered: false });
  if (attempt.src !== src) setAttempt({ src, failures: 0, recovered: false });
  const { failures } = attempt;
  const retrying = failures > 0 && !attempt.recovered;

  useEffect(() => {
    const wait = RETRIES[failures - 1];
    if (!src || !retrying || wait === undefined) return;
    let current = true;
    const update = (change: Partial<typeof attempt>) => {
      if (current) setAttempt((old) => (old.src === src ? { ...old, ...change } : old));
    };
    const timer = setTimeout(() => {
      const image = new Image();
      image.onload = () => update({ recovered: true });
      image.onerror = () => update({ failures: failures + 1 });
      image.src = retryUrl(src, failures);
    }, wait);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [src, retrying, failures]);

  if (!src || retrying) {
    if (props.ifMissing === "nothing") return null;
    return (
      <CardPlaceholder alt={props.alt} className={props.className} name={props.nameIfMissing} />
    );
  }
  const retry = (url: string) => retryUrl(url, failures);
  const classes = [props.className, props.ifMissing !== "nothing" && "card-img"];
  return (
    <img
      className={classes.filter(Boolean).join(" ") || undefined}
      src={retry(src)}
      srcSet={
        props.zoom && card?.image !== undefined
          ? `${retry(imageUrl(card.image, "m"))} ${IMAGE_WIDTHS.m}w, ${retry(imageUrl(card.image, "g"))} ${IMAGE_WIDTHS.g}w`
          : undefined
      }
      sizes={props.zoom ? `${IMAGE_WIDTHS.m}px` : undefined}
      alt={props.alt ?? ""}
      width={props.width}
      height={props.height}
      loading={props.lazy && !props.priority ? "lazy" : undefined}
      fetchPriority={props.priority ? "high" : undefined}
      decoding="async"
      onError={() =>
        setAttempt((old) =>
          old.src === src ? { ...old, failures: old.failures + 1, recovered: false } : old,
        )
      }
    />
  );
}

function retryUrl(url: string, attempt: number) {
  return attempt ? `${url}?tentativa=${attempt}` : url;
}

function CardPlaceholder(props: { alt?: string; className?: string; name?: string }) {
  return (
    <span
      className={["card-placeholder", props.className].filter(Boolean).join(" ")}
      role={props.alt ? "img" : undefined}
      aria-label={props.alt || undefined}
      aria-hidden={props.alt ? undefined : true}
    >
      {props.name && <span className="card-placeholder-name">{props.name}</span>}
    </span>
  );
}

const preloading = new Set<HTMLImageElement>();

export function preloadCardImages(
  cards: (CardSummary | undefined)[],
  size: "p" | "m",
  priority: "high" | "low" = "high",
) {
  for (const card of cards) {
    if (card?.image === undefined) continue;
    const image = new Image();
    if (priority === "low") image.fetchPriority = "low";
    const done = () => preloading.delete(image);
    image.onload = done;
    image.onerror = done;
    preloading.add(image);
    image.src = imageUrl(card.image, size);
  }
}
