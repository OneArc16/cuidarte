import { type AuthUser } from "@cuidarte/contracts";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";

import { type Navigate } from "@/app/hooks/use-app-navigation";

import { ActaEntregaBatchForm } from "../components/acta-entrega-batch-form";
import { resolveActaEntregaApiError } from "../lib/acta-entrega-formatters";
import { ACTAS_ENTREGA_PATH } from "../lib/acta-entrega-paths";
import {
  useActaEntregaCategoriaOptionsQuery,
  useActaEntregaTenantOptionsQuery,
  useCreateActaEntregaBatchMutation,
} from "../model/acta-entrega-queries";

type ActaEntregaCreatePageProps = {
  navigate: Navigate;
  user: AuthUser;
};

export function ActaEntregaCreatePage({ navigate, user }: ActaEntregaCreatePageProps) {
  const shouldSelectTenant = user.role === "super_admin";
  const [selectedTenantId, setSelectedTenantId] = useState(
    shouldSelectTenant ? "" : (user.tenantId ?? ""),
  );
  const tenantOptionsQuery = useActaEntregaTenantOptionsQuery(shouldSelectTenant);
  const categoriaTenantId = selectedTenantId.trim() === "" ? null : selectedTenantId;
  const categoriasQuery = useActaEntregaCategoriaOptionsQuery(
    categoriaTenantId,
    !shouldSelectTenant || categoriaTenantId !== null,
  );
  const createMutation = useCreateActaEntregaBatchMutation();

  return (
    <section className="alimentacion-form-stack" aria-labelledby="acta-entrega-create-title">
      <h1 className="visually-hidden" id="acta-entrega-create-title">
        Nueva acta de entrega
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
        <span className="alimentacion-form-nav__context">Nueva acta de entrega</span>
      </div>

      <ActaEntregaBatchForm
        categoriaOptions={categoriasQuery.data?.categorias ?? []}
        categoriasLoaded={categoriasQuery.isSuccess}
        error={
          resolveActaEntregaApiError(createMutation.error) ??
          resolveActaEntregaApiError(categoriasQuery.error) ??
          resolveActaEntregaApiError(tenantOptionsQuery.error)
        }
        isPending={createMutation.isPending}
        isTenantOptionsLoading={tenantOptionsQuery.isLoading}
        selectedTenantId={selectedTenantId}
        shouldSelectTenant={shouldSelectTenant}
        tenantOptions={tenantOptionsQuery.data?.tenants ?? []}
        onCancel={() => navigate(ACTAS_ENTREGA_PATH)}
        onSubmit={(request) => {
          createMutation.mutate(request, {
            onSuccess: () => {
              navigate(ACTAS_ENTREGA_PATH);
            },
          });
        }}
        onTenantChange={setSelectedTenantId}
      />
    </section>
  );
}
