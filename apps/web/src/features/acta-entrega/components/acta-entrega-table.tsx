import { type ActaEntregaListItem } from "@cuidarte/contracts";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ListChecks,
  LoaderCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";

import "../acta-entrega.css";

const ACTAS_ENTREGA_PAGE_SIZE = 20;

type ActaEntregaTableProps = {
  /** Changes whenever the filters change, so the list goes back to the first page. */
  resetPageKey: string;
  canExport: boolean;
  canManage: boolean;
  downloadingAdultoMayorId: string | null;
  isLoading: boolean;
  records: ActaEntregaListItem[];
  showTenantColumn: boolean;
  onDeleteRecords: (params: { recordIds: string[] }) => void;
  onDownloadPerson: (adultoMayorId: string) => void;
  onOpenEdit: (recordId: string) => void;
};

type ActaEntregaGroupedRecord = {
  id: string;
  adultoMayorId: string;
  documentNumber: string;
  fullName: string;
  tenantName: string;
  records: ActaEntregaListItem[];
};

export function ActaEntregaTable({
  canExport,
  canManage,
  downloadingAdultoMayorId,
  isLoading,
  onDeleteRecords,
  onDownloadPerson,
  onOpenEdit,
  records,
  resetPageKey,
  showTenantColumn,
}: ActaEntregaTableProps) {
  const [requestedPage, setRequestedPage] = useState(1);
  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(new Set());
  const [selectedRecordIds, setSelectedRecordIds] = useState<Set<string>>(new Set());
  const shouldReduceMotion = useReducedMotion();
  const toggleGroupRows = useCallback((groupId: string) => {
    setExpandedGroupIds((current) => {
      const next = new Set(current);

      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }

      return next;
    });
  }, []);

  const groupedRecords = useMemo(() => {
    const groupsByAdulto = new Map<string, ActaEntregaGroupedRecord>();

    for (const record of records) {
      const existingGroup = groupsByAdulto.get(record.adultoMayorId);

      if (existingGroup !== undefined) {
        existingGroup.records.push(record);
        continue;
      }

      groupsByAdulto.set(record.adultoMayorId, {
        id: record.adultoMayorId,
        adultoMayorId: record.adultoMayorId,
        documentNumber: record.documentNumber,
        fullName: record.fullName,
        tenantName: record.tenantName,
        records: [record],
      });
    }

    return Array.from(groupsByAdulto.values())
      .map((group) => ({
        ...group,
        records: [...group.records].sort((left, right) =>
          right.deliveryDate.localeCompare(left.deliveryDate),
        ),
      }))
      .sort((left, right) =>
        left.fullName.localeCompare(right.fullName, "es", { sensitivity: "base" }),
      );
  }, [records]);

  useEffect(() => {
    setRequestedPage(1);
  }, [resetPageKey]);

  const totalPages = Math.max(1, Math.ceil(groupedRecords.length / ACTAS_ENTREGA_PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  const pagedGroups = groupedRecords.slice(
    (currentPage - 1) * ACTAS_ENTREGA_PAGE_SIZE,
    currentPage * ACTAS_ENTREGA_PAGE_SIZE,
  );

  useEffect(() => {
    const availableIds = new Set(
      records.filter((record) => record.canDelete).map((record) => record.id),
    );

    setSelectedRecordIds((current) => {
      const next = new Set([...current].filter((id) => availableIds.has(id)));

      return next.size === current.size ? current : next;
    });
  }, [records]);

  function toggleRecordSelection(recordId: string) {
    setSelectedRecordIds((current) => {
      const next = new Set(current);

      if (next.has(recordId)) {
        next.delete(recordId);
      } else {
        next.add(recordId);
      }

      return next;
    });
  }

  function toggleGroupSelection(recordsToToggle: ActaEntregaListItem[]) {
    const deletableIds = recordsToToggle
      .filter((record) => record.canDelete)
      .map((record) => record.id);
    const areAllSelected =
      deletableIds.length > 0 && deletableIds.every((id) => selectedRecordIds.has(id));

    setSelectedRecordIds((current) => {
      const next = new Set(current);

      for (const id of deletableIds) {
        if (areAllSelected) {
          next.delete(id);
        } else {
          next.add(id);
        }
      }

      return next;
    });
  }

  if (isLoading) {
    return (
      <div className="alimentacion-table-wrap" role="status">
        <table className="alimentacion-table acta-entrega-table">
          <tbody>
            <tr>
              <td>Cargando actas de entrega...</td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }

  const columnCount = 7 + Number(showTenantColumn);

  return (
    <>
      <div className="alimentacion-table-wrap">
        <table className="alimentacion-table acta-entrega-table">
          <thead>
            <tr>
              <th scope="col">Cédula</th>
              <th scope="col">Nombre</th>
              <th scope="col">Fecha</th>
              <th className="alimentacion-cell-dias-entregados" scope="col">
                Actas
              </th>
              <th scope="col">Categoría</th>
              <th scope="col">Descripción</th>
              {showTenantColumn ? <th scope="col">Centro</th> : null}
              <th scope="col">Acción</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={columnCount}>No hay actas de entrega para los filtros actuales.</td>
              </tr>
            ) : (
              pagedGroups.map((group) => {
                const latestRecord = group.records[0];

                if (latestRecord === undefined) {
                  return null;
                }

                const isExpanded = expandedGroupIds.has(group.id);
                const detailRowsRegionId = `acta-entrega-registros-${group.id}`;
                const deletableRecords = group.records.filter((record) => record.canDelete);
                const selectedIds = deletableRecords
                  .filter((record) => selectedRecordIds.has(record.id))
                  .map((record) => record.id);
                const areAllSelected =
                  deletableRecords.length > 0 && selectedIds.length === deletableRecords.length;

                return (
                  <Fragment key={group.id}>
                    <tr className={`alimentacion-group-row ${isExpanded ? "is-expanded" : ""}`}>
                      <td>{group.documentNumber}</td>
                      <td className="alimentacion-cell-name">
                        <button
                          className="alimentacion-record-trigger"
                          type="button"
                          aria-controls={detailRowsRegionId}
                          aria-expanded={isExpanded}
                          data-tooltip="Mostrar actas del adulto mayor"
                          onClick={() => toggleGroupRows(group.id)}
                        >
                          <strong>{group.fullName}</strong>
                        </button>
                      </td>
                      <td>{latestRecord.deliveryDate}</td>
                      <td className="alimentacion-cell-dias-entregados">
                        <strong>{group.records.length}</strong>
                      </td>
                      <td aria-label="Ver categorías en el detalle" />
                      <td aria-label="Ver descripciones en el detalle" />
                      {showTenantColumn ? <td>{group.tenantName}</td> : null}
                      <td>
                        <div className="alimentacion-table-row-actions">
                          {canExport ? (
                            <button
                              className="alimentacion-row-action alimentacion-row-action--export"
                              type="button"
                              aria-label={
                                downloadingAdultoMayorId === group.adultoMayorId
                                  ? `Descargando actas de ${group.fullName}`
                                  : `Descargar actas de ${group.fullName}`
                              }
                              data-tooltip={
                                downloadingAdultoMayorId === group.adultoMayorId
                                  ? "Descargando actas..."
                                  : "Descargar actas"
                              }
                              disabled={downloadingAdultoMayorId === group.adultoMayorId}
                              onClick={() => onDownloadPerson(group.adultoMayorId)}
                            >
                              {downloadingAdultoMayorId === group.adultoMayorId ? (
                                <LoaderCircle aria-hidden="true" className="alimentacion-spin" />
                              ) : (
                                <Download aria-hidden="true" />
                              )}
                            </button>
                          ) : null}
                          {deletableRecords.length > 0 ? (
                            <>
                              <button
                                className="alimentacion-row-action alimentacion-row-action--select"
                                type="button"
                                aria-label={`${areAllSelected ? "Quitar selección de" : "Seleccionar todas las"} actas de ${group.fullName}`}
                                data-tooltip={
                                  areAllSelected
                                    ? "Quitar selección"
                                    : "Seleccionar todas las actas"
                                }
                                onClick={() => toggleGroupSelection(group.records)}
                              >
                                <ListChecks aria-hidden="true" />
                              </button>
                              <button
                                className="alimentacion-row-action alimentacion-row-action--danger"
                                type="button"
                                aria-label={`Eliminar ${selectedIds.length} actas de ${group.fullName}`}
                                data-tooltip={
                                  selectedIds.length === 0
                                    ? "Selecciona actas para eliminar"
                                    : `Eliminar ${selectedIds.length} actas seleccionadas`
                                }
                                disabled={selectedIds.length === 0}
                                onClick={() => {
                                  onDeleteRecords({ recordIds: selectedIds });
                                  setSelectedRecordIds((current) => {
                                    const next = new Set(current);

                                    for (const id of selectedIds) next.delete(id);

                                    return next;
                                  });
                                }}
                              >
                                <Trash2 aria-hidden="true" />
                              </button>
                            </>
                          ) : null}
                          <button
                            className="alimentacion-row-action alimentacion-row-action--toggle"
                            type="button"
                            aria-controls={detailRowsRegionId}
                            aria-expanded={isExpanded}
                            aria-label={`${isExpanded ? "Ocultar" : "Mostrar"} actas de ${group.fullName}`}
                            data-tooltip={isExpanded ? "Ocultar actas" : "Mostrar actas"}
                            onClick={() => toggleGroupRows(group.id)}
                          >
                            <motion.span
                              className="alimentacion-toggle-icon"
                              initial={false}
                              animate={{ rotate: isExpanded ? 180 : 0 }}
                              transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                            >
                              <ChevronDown aria-hidden="true" />
                            </motion.span>
                          </button>
                        </div>
                      </td>
                    </tr>

                    <AnimatePresence initial={false}>
                      {isExpanded
                        ? group.records.map((record, index) => (
                            <motion.tr
                              key={record.id}
                              className={`alimentacion-detail-row ${index === 0 ? "alimentacion-detail-row--first" : ""}`}
                              id={index === 0 ? detailRowsRegionId : undefined}
                              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                              transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                            >
                              <td>{record.documentNumber}</td>
                              <td className="alimentacion-cell-name">
                                <strong>{record.fullName}</strong>
                              </td>
                              <td>{record.deliveryDate}</td>
                              <td
                                aria-label="Detalle por acta"
                                className="alimentacion-cell-dias-entregados"
                              >
                                —
                              </td>
                              <td>{record.categoriaName}</td>
                              <td
                                className="acta-entrega-cell-description"
                                title={record.description}
                              >
                                {record.description}
                              </td>
                              {showTenantColumn ? <td>{record.tenantName}</td> : null}
                              <td>
                                <div className="alimentacion-table-row-actions">
                                  {record.canDelete ? (
                                    <label
                                      className="alimentacion-detail-select"
                                      title="Seleccionar acta para eliminar"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={selectedRecordIds.has(record.id)}
                                        aria-label={`Seleccionar el acta del ${record.deliveryDate} de ${record.fullName}`}
                                        onChange={() => toggleRecordSelection(record.id)}
                                      />
                                    </label>
                                  ) : null}
                                  {canManage ? (
                                    <button
                                      className="alimentacion-row-action"
                                      type="button"
                                      aria-label={`Editar acta de ${record.fullName} del día ${record.deliveryDate}`}
                                      data-tooltip="Editar acta"
                                      onClick={() => onOpenEdit(record.id)}
                                    >
                                      <Pencil aria-hidden="true" />
                                    </button>
                                  ) : null}
                                </div>
                              </td>
                            </motion.tr>
                          ))
                        : null}
                    </AnimatePresence>
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <nav className="adultos-pagination" aria-label="Paginación de actas de entrega">
          <button
            className="outline-action adultos-pagination__button"
            type="button"
            aria-label="Página anterior"
            data-tooltip="Página anterior"
            disabled={currentPage === 1}
            onClick={() => setRequestedPage(currentPage - 1)}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <span className="adultos-pagination__page" aria-live="polite">
            <span className="visually-hidden">Página </span>
            {currentPage}
          </span>
          <button
            className="outline-action adultos-pagination__button"
            type="button"
            aria-label="Página siguiente"
            data-tooltip="Página siguiente"
            disabled={currentPage === totalPages}
            onClick={() => setRequestedPage(Math.min(totalPages, currentPage + 1))}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </nav>
      ) : null}
    </>
  );
}
