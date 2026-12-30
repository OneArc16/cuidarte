import { type AuthUser } from "@cuidarte/contracts";
import { Download, LoaderCircle, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { type Navigate } from "@/app/hooks/use-app-navigation";
import { downloadBlob } from "@/features/alimentacion/lib/download-file";

import { downloadActasEntregaZip } from "../api/acta-entrega-api";
import { ActaEntregaTable } from "../components/acta-entrega-table";
import { ActaEntregaToolbar } from "../components/acta-entrega-toolbar";
import {
  type ActaEntregaFilterState,
  loadActaEntregaFilters,
  saveActaEntregaFilters,
} from "../lib/acta-entrega-filter-state";
import {
  getCurrentMonthInputValue,
  resolveActaEntregaApiError,
} from "../lib/acta-entrega-formatters";
import { ACTAS_ENTREGA_NEW_PATH, buildActaEntregaEditPath } from "../lib/acta-entrega-paths";
import { canExportActaEntrega, canManageActaEntrega } from "../lib/acta-entrega-permissions";
import {
  useActaEntregaListQuery,
  useActaEntregaTenantOptionsQuery,
  useDeleteActasEntregaMutation,
} from "../model/acta-entrega-queries";

type ActaEntregaIndexPageProps = {
  navigate: Navigate;
  user: AuthUser;
};

export function ActaEntregaIndexPage({ navigate, user }: ActaEntregaIndexPageProps) {
  const defaultFilters: ActaEntregaFilterState = {
    search: "",
    deliveryMonth: getCurrentMonthInputValue(),
    tenantId: "",
  };
  const [filters, setFilters] = useState(() => loadActaEntregaFilters(user.id, defaultFilters));
  const { search, deliveryMonth, tenantId: selectedTenantId } = filters;

  useEffect(() => {
    saveActaEntregaFilters(user.id, filters);
  }, [filters, user.id]);

  const showTenantFilter = user.role === "super_admin";
  const tenantOptionsQuery = useActaEntregaTenantOptionsQuery(showTenantFilter);
  const canManageRecords = canManageActaEntrega(user);
  const effectiveDeliveryMonth = deliveryMonth.trim() === "" ? null : deliveryMonth;
  const listTenantId = showTenantFilter
    ? selectedTenantId === ""
      ? null
      : selectedTenantId
    : user.tenantId;
  const actasQuery = useActaEntregaListQuery({
    search,
    deliveryMonth: effectiveDeliveryMonth,
    tenantId: listTenantId,
  });
  const deleteMutation = useDeleteActasEntregaMutation();
  const canExportActas = canExportActaEntrega(user);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadingAdultoMayorId, setDownloadingAdultoMayorId] = useState<string | null>(null);
  const hasActas = (actasQuery.data?.actas.length ?? 0) > 0;

  async function handleDownloadActas(adultoMayorId: string | null = null) {
    if (adultoMayorId === null) {
      setIsDownloading(true);
    } else {
      setDownloadingAdultoMayorId(adultoMayorId);
    }

    try {
      const file = await downloadActasEntregaZip({
        search,
        deliveryMonth: effectiveDeliveryMonth,
        tenantId: listTenantId,
        adultoMayorId,
      });

      downloadBlob(file.blob, file.filename);
    } catch (error: unknown) {
      toast.error(
        resolveActaEntregaApiError(error) ?? "No fue posible descargar las actas de entrega.",
      );
    } finally {
      if (adultoMayorId === null) {
        setIsDownloading(false);
      } else {
        setDownloadingAdultoMayorId(null);
      }
    }
  }

  function handleDeleteRecords(params: { recordIds: string[] }) {
    deleteMutation.reset();
    deleteMutation.mutate(
      { recordIds: params.recordIds },
      {
        onSuccess: () => {
          toast.success(
            params.recordIds.length === 1
              ? "Acta de entrega eliminada."
              : `${params.recordIds.length} actas de entrega eliminadas.`,
          );
        },
        onError: (error: unknown) =>
          toast.error(
            resolveActaEntregaApiError(error) ?? "No fue posible eliminar las actas seleccionadas.",
          ),
      },
    );
  }

  return (
    <section className="alimentacion-stack" aria-labelledby="acta-entrega-title">
      <h1 className="visually-hidden" id="acta-entrega-title">
        Actas de entrega
      </h1>

      <ActaEntregaToolbar
        deliveryMonth={deliveryMonth}
        isTenantOptionsLoading={tenantOptionsQuery.isLoading}
        search={search}
        selectedTenantId={selectedTenantId}
        showTenantFilter={showTenantFilter}
        tenantOptions={tenantOptionsQuery.data?.tenants ?? []}
        exportButton={
          canExportActas ? (
            <div className="module-report-actions">
              <button
                className="alimentacion-zip-action"
                type="button"
                aria-label="Descargar actas"
                data-tooltip="Descargar actas"
                disabled={isDownloading || !hasActas}
                onClick={() => void handleDownloadActas()}
              >
                {isDownloading ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : (
                  <Download aria-hidden="true" />
                )}
              </button>
            </div>
          ) : undefined
        }
        onMonthChange={(value) => setFilters((current) => ({ ...current, deliveryMonth: value }))}
        onSearchChange={(value) => setFilters((current) => ({ ...current, search: value }))}
        onTenantChange={(value) => setFilters((current) => ({ ...current, tenantId: value }))}
      />

      {actasQuery.isError ? (
        <p className="form-error" role="alert">
          {resolveActaEntregaApiError(actasQuery.error)}
        </p>
      ) : null}

      <ActaEntregaTable
        canExport={canExportActas}
        canManage={canManageRecords}
        downloadingAdultoMayorId={downloadingAdultoMayorId}
        isLoading={actasQuery.isLoading}
        records={actasQuery.data?.actas ?? []}
        resetPageKey={`${search}|${effectiveDeliveryMonth ?? ""}|${listTenantId ?? ""}`}
        showTenantColumn={showTenantFilter}
        onDeleteRecords={handleDeleteRecords}
        onDownloadPerson={(adultoMayorId) => void handleDownloadActas(adultoMayorId)}
        onOpenEdit={(recordId) => navigate(buildActaEntregaEditPath(recordId))}
      />

      {canManageRecords ? (
        <button
          className="alimentacion-floating-action"
          type="button"
          aria-label="Agregar acta de entrega"
          data-tooltip="Agregar acta de entrega"
          onClick={() => navigate(ACTAS_ENTREGA_NEW_PATH)}
        >
          <Plus aria-hidden="true" />
        </button>
      ) : null}
    </section>
  );
}
