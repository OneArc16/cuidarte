import { type AuthUser } from "@cuidarte/contracts";
import { ChevronLeft } from "lucide-react";

import { type Navigate } from "@/app/hooks/use-app-navigation";

import {
  ACTAS_ENTREGA_NEW_PATH,
  ACTAS_ENTREGA_PATH,
  getActaEntregaEditIdFromPath,
} from "../lib/acta-entrega-paths";
import { ActaEntregaCreatePage } from "./acta-entrega-create-page";
import { ActaEntregaEditPage } from "./acta-entrega-edit-page";
import { ActaEntregaIndexPage } from "./acta-entrega-index-page";

type ActaEntregaPageProps = {
  navigate: Navigate;
  path: string;
  user: AuthUser;
};

export function ActaEntregaPage({ navigate, path, user }: ActaEntregaPageProps) {
  if (path === ACTAS_ENTREGA_PATH) {
    return <ActaEntregaIndexPage navigate={navigate} user={user} />;
  }

  if (path === ACTAS_ENTREGA_NEW_PATH) {
    return <ActaEntregaCreatePage navigate={navigate} user={user} />;
  }

  const recordId = getActaEntregaEditIdFromPath(path);

  if (recordId !== null) {
    return <ActaEntregaEditPage navigate={navigate} recordId={recordId} />;
  }

  return (
    <section className="alimentacion-empty" aria-labelledby="acta-entrega-not-found-title">
      <p className="eyebrow">Actas de entrega</p>
      <h2 id="acta-entrega-not-found-title">Ruta no encontrada</h2>
      <button className="outline-action" type="button" onClick={() => navigate(ACTAS_ENTREGA_PATH)}>
        <ChevronLeft aria-hidden="true" />
        <span>Volver</span>
      </button>
    </section>
  );
}
