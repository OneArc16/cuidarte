import * as Dialog from "@radix-ui/react-dialog";
import { Download, LoaderCircle, X } from "lucide-react";
import { useState } from "react";

import { useCreateReportExport } from "@/features/reports/model/use-create-report-export";

import { useActaEntregaCategoriaOptionsQuery } from "../model/acta-entrega-queries";
import "../acta-entrega.css";

type ActaEntregaExportDialogProps = {
  period: string;
  tenantId: string | null;
  search: string;
  className?: string;
};

export function ActaEntregaExportDialog({
  period,
  tenantId,
  search,
  className,
}: ActaEntregaExportDialogProps) {
  const [open, setOpen] = useState(false);
  const [categoriaId, setCategoriaId] = useState("");
  const categoriasQuery = useActaEntregaCategoriaOptionsQuery(tenantId, open && tenantId !== null);
  const { createExport, isEquivalentJobActive, isRequesting } = useCreateReportExport({
    type: "ACTAS_ENTREGA",
    period,
    tenantId,
  });
  const filters = {
    search,
    activityTypeId: null,
    organizer: null,
    categoriaId: categoriaId || null,
  };
  const isBusy = isRequesting || isEquivalentJobActive(filters);

  async function confirm() {
    if (await createExport(filters)) {
      setOpen(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setCategoriaId("");
        }
      }}
    >
      <Dialog.Trigger asChild>
        <button
          className={className ?? "icon-action report-export-button"}
          type="button"
          aria-label="Descargar actas"
          disabled={tenantId === null}
          data-tooltip={
            tenantId === null ? "Selecciona un centro para exportar" : "Descargar actas"
          }
        >
          <Download aria-hidden="true" />
          <span className="visually-hidden">Descargar actas</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="report-history-dialog__overlay" />
        <Dialog.Content className="report-history-dialog acta-entrega-export-dialog">
          <div className="report-history-dialog__header">
            <div>
              <Dialog.Title>Descargar actas de entrega</Dialog.Title>
              <Dialog.Description>
                Elige una categoría específica o descarga todas.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button className="report-history-dialog__close" type="button" aria-label="Cerrar">
                ×
              </button>
            </Dialog.Close>
          </div>
          <label className="alimentacion-form-field acta-entrega-form-field">
            <span>Categoría</span>
            <select value={categoriaId} onChange={(event) => setCategoriaId(event.target.value)}>
              <option value="">Todas las categorías</option>
              {(categoriasQuery.data?.categorias ?? []).map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.name}
                </option>
              ))}
            </select>
          </label>
          <div className="alimentacion-form-actions">
            <button
              className="outline-action alimentacion-form-action alimentacion-form-action--cancel"
              type="button"
              onClick={() => setOpen(false)}
            >
              <X aria-hidden="true" />
              Cancelar
            </button>
            <button
              className="primary-action alimentacion-form-action alimentacion-form-action--save"
              type="button"
              disabled={isBusy}
              onClick={() => void confirm()}
            >
              {isBusy ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Download aria-hidden="true" />
              )}
              Descargar
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
