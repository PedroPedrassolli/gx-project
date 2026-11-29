import { Link } from "react-router";
import type { Switch } from "./api.ts";
import { useSession } from "./account/session.ts";
import { PageNotice } from "./PageNotice.tsx";

export const useMaintenance = (key: Switch) => useSession().data?.maintenance?.[key];

export function MaintenanceNotice(props: { title: string; message: string }) {
  return (
    <PageNotice title={props.title}>
      <p role="status">Em manutenção.</p>
      <p>{props.message}</p>
      <p>
        <Link to="/">Voltar para o início</Link>
      </p>
    </PageNotice>
  );
}
