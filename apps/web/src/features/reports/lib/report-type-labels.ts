import { type ReportType } from "@cuidarte/contracts";

type ReportTypeLabels = {
  /** Short label used in task lists and history rows. */
  label: string;
  /** Longer description shown in the history dialog header. */
  description: string;
};

const REPORT_TYPE_LABELS: Record<ReportType, ReportTypeLabels> = {
  ACTAS_SESIONES_GRUPALES: {
    label: "Actas de sesiones",
    description: "Actas de sesiones grupales",
  },
  FORMATOS_ENTREGA_ALIMENTACION: {
    label: "Formatos de alimentos",
    description: "Formatos de entrega de alimentos",
  },
  ACTAS_ENTREGA: {
    label: "Actas de entrega",
    description: "Actas de entrega",
  },
};

export function formatReportType(type: ReportType): string {
  return REPORT_TYPE_LABELS[type].label;
}

export function describeReportType(type: ReportType): string {
  return REPORT_TYPE_LABELS[type].description;
}
