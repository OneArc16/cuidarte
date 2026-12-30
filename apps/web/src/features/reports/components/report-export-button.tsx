import { Download, LoaderCircle } from "lucide-react";
import { type ReportActivityFilters, type ReportType } from "@cuidarte/contracts";

import { useCreateReportExport } from "../model/use-create-report-export";

type ReportExportButtonProps = {
  type: ReportType;
  period: string;
  tenantId: string | null;
  className?: string;
  filters?: ReportActivityFilters;
};

export function ReportExportButton({
  type,
  period,
  tenantId,
  className,
  filters,
}: ReportExportButtonProps) {
  const { createExport, isEquivalentJobActive, isRequesting } = useCreateReportExport({
    type,
    period,
    tenantId,
  });
  const isBusy = isRequesting || isEquivalentJobActive(filters);
  const isDisabled = isBusy || tenantId === null;
  return (
    <button
      className={className ?? "icon-action report-export-button"}
      type="button"
      aria-label={isBusy ? "Generando ZIP" : "Exportar ZIP"}
      onClick={() => void createExport(filters)}
      disabled={isDisabled}
      data-tooltip={tenantId === null ? "Selecciona un centro para exportar" : "Generar ZIP"}
    >
      {isBusy ? (
        <LoaderCircle className="animate-spin" aria-hidden="true" />
      ) : (
        <Download aria-hidden="true" />
      )}
      <span className="visually-hidden">{isBusy ? "Generando ZIP…" : "Exportar ZIP"}</span>
    </button>
  );
}
