import { type ReactNode, useEffect, useRef } from "react";
import { Link } from "react-router";
import { PageNotice } from "../PageNotice.tsx";

type Props = { title: string; to: string; action: string; children: ReactNode };

export function DonePage({ title, to, action, children }: Props) {
  const message = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    message.current?.focus({ preventScroll: true });
  }, []);

  return (
    <PageNotice title={title}>
      <p role="status" tabIndex={-1} ref={message}>
        {children}
      </p>
      <p>
        <Link className="cta" to={to}>
          {action}
        </Link>
      </p>
    </PageNotice>
  );
}
