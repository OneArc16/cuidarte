import { useState } from "react";
import { toast } from "sonner";
import {
  buildReportFilterKey,
  type ReportActivityFilters,
  type ReportType,
} from "@cuidarte/contracts";

import * as reportsApi from "../api/reports-api";
import { useReportDownloads } from "./report-downloads-context";

type UseCreateReportExportParams = {
  type: ReportType;
  period: string;
  tenantId: string | null;
};

/**
 * Creates an async report job and registers it in the download center. `isBusy` is true while
 * the request is in flight or an equivalent job (same type, period and filters) is still active.
 */
export function useCreateReportExport({ type, period, tenantId }: UseCreateReportExportParams) {
  const [isRequesting, setIsRequesting] = useState(false);
  const { tasks, registerReport } = useReportDownloads();

  async function createExport(filters?: ReportActivityFilters): Promise<boolean> {
    setIsRequesting(true);
    try {
      const response = await reportsApi.createReport({ type, period, tenantId, filters });
      registerReport(response.report);
      toast.info("Exportación iniciada. El ZIP se descargará al estar listo.");
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No fue posible iniciar la exportación.",
      );
      return false;
    } finally {
      setIsRequesting(false);
    }
  }

  function isEquivalentJobActive(filters?: ReportActivityFilters): boolean {
    const filterKey = buildReportFilterKey(type, filters);

    return tasks.some(
      (task) =>
        task.type === type &&
        task.period === period &&
        (task.filterKey ?? "") === filterKey &&
        (task.status === "pending" || task.status === "processing" || task.status === "ready"),
    );
  }

  return { createExport, isEquivalentJobActive, isRequesting };
}
