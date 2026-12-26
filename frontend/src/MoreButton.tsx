import { BusyButton } from "./BusyButton.tsx";

type Props = {
  list: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };
};

export function MoreButton({ list }: Props) {
  if (!list.hasNextPage) return null;

  return (
    <p className="actions">
      <BusyButton
        type="button"
        className="secondary"
        busy={list.isFetchingNextPage}
        onClick={() => list.fetchNextPage()}
      >
        Carregar mais
      </BusyButton>
    </p>
  );
}
