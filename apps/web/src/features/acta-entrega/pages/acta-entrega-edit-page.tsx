import { ChevronLeft } from "lucide-react";

import { type Navigate } from "@/app/hooks/use-app-navigation";

import { ActaEntregaRecordForm } from "../components/acta-entrega-record-form";
import { resolveActaEntregaApiError } from "../lib/acta-entrega-formatters";
import { ACTAS_ENTREGA_PATH } from "../lib/acta-entrega-paths";
import {
  useActaEntregaCategoriaOptionsQuery,
  useActaEntregaRecordQuery,
  useUpdateActaEntregaMutation,
} from "../model/acta-entrega-queries";

type ActaEntregaEditPageProps = {
  navigate: Navigate;
  recordId: string;
};

export function ActaEntregaEditPage({ navigate, recordId }: ActaEntregaEditPageProps) {
  const recordQuery = useActaEntregaRecordQuery(recordId);
  const categoriasQuery = useActaEntregaCategoriaOptionsQuery(
    recordQuery.data?.tenantId ?? null,
    recordQuery.data !== undefined,
  );
  const updateMutation = useUpdateActaEntregaMutation(recordId);

  return (
    <section className="alimentacion-form-stack" aria-labelledby="acta-entrega-edit-title">
      <h1 className="visually-hidden" id="acta-entrega-edit-title">
        Editar acta de entrega
      </h1>

      <div className="alimentacion-form-nav">
        <button
          className="outline-action alimentacion-back-action"
          type="button"
          onClick={() => navigate(ACTAS_ENTREGA_PATH)}
        >
          <ChevronLeft aria-hidden="true" />
          <span>Volver</span>
        </button>
        <span className="alimentacion-form-nav__context">Editar acta de entrega</span>
      </div>

      {recordQuery.isLoading ? <p role="status">Cargando acta...</p> : null}

      {recordQuery.isError ? (
        <p className="form-error" role="alert">
          {resolveActaEntregaApiError(recordQuery.error)}
        </p>
      ) : null}

      {recordQuery.data !== undefined ? (
        <ActaEntregaRecordForm
          categorias={categoriasQuery.data?.categorias ?? []}
          error={
            resolveActaEntregaApiError(updateMutation.error) ??
            resolveActaEntregaApiError(categoriasQuery.error)
          }
          isPending={updateMutation.isPending}
          record={recordQuery.data}
          onCancel={() => navigate(ACTAS_ENTREGA_PATH)}
          onSubmit={(request) => {
            updateMutation.mutate(request, {
              onSuccess: () => {
                navigate(ACTAS_ENTREGA_PATH);
              },
            });
          }}
        />
      ) : null}
    </section>
  );
}
