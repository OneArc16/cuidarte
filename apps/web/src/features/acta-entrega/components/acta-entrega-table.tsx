import { type ActaEntregaListItem } from "@cuidarte/contracts";
import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import "../acta-entrega.css";

type ActaEntregaTableProps = {
  canManage: boolean;
  isLoading: boolean;
  records: ActaEntregaListItem[];
  showTenantColumn: boolean;
  onDeleteRecords: (params: { recordIds: string[] }) => void;
  onOpenEdit: (recordId: string) => void;
};

export function ActaEntregaTable({
  canManage,
  isLoading,
  onDeleteRecords,
  onOpenEdit,
  records,
  showTenantColumn,
}: ActaEntregaTableProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const deletableIds = records.filter((record) => record.canDelete).map((record) => record.id);
  const hasDeletable = deletableIds.length > 0;

  useEffect(() => {
    const available = new Set(deletableIds);

    setSelectedIds((current) => {
      const next = new Set([...current].filter((id) => available.has(id)));

      return next.size === current.size ? current : next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records]);

  function toggle(recordId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (next.has(recordId)) {
        next.delete(recordId);
      } else {
        next.add(recordId);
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

  const allSelected = hasDeletable && deletableIds.every((id) => selectedIds.has(id));
  const columnCount = 6 + Number(showTenantColumn) + Number(hasDeletable);

  return (
    <>
      {hasDeletable ? (
        <div className="acta-entrega-bulk-bar">
          <button
            className="alimentacion-row-action alimentacion-row-action--danger"
            type="button"
            aria-label={`Eliminar ${selectedIds.size} actas seleccionadas`}
            data-tooltip={
              selectedIds.size === 0
                ? "Selecciona actas para eliminar"
                : `Eliminar ${selectedIds.size} seleccionadas`
            }
            disabled={selectedIds.size === 0}
            onClick={() => {
              onDeleteRecords({ recordIds: [...selectedIds] });
              setSelectedIds(new Set());
            }}
          >
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className="alimentacion-table-wrap">
        <table className="alimentacion-table acta-entrega-table">
          <thead>
            <tr>
              {hasDeletable ? (
                <th className="acta-entrega-cell-select" scope="col">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todas las actas"
                    checked={allSelected}
                    onChange={() => setSelectedIds(allSelected ? new Set() : new Set(deletableIds))}
                  />
                </th>
              ) : null}
              {showTenantColumn ? <th scope="col">Centro</th> : null}
              <th scope="col">Documento</th>
              <th scope="col">Nombre</th>
              <th scope="col">Fecha</th>
              <th scope="col">Categoría</th>
              <th scope="col">Descripción</th>
              <th scope="col">Acción</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={columnCount}>No hay actas de entrega para los filtros actuales.</td>
              </tr>
            ) : (
              records.map((record) => (
                <tr key={record.id}>
                  {hasDeletable ? (
                    <td className="acta-entrega-cell-select">
                      {record.canDelete ? (
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar acta de ${record.fullName}`}
                          checked={selectedIds.has(record.id)}
                          onChange={() => toggle(record.id)}
                        />
                      ) : null}
                    </td>
                  ) : null}
                  {showTenantColumn ? <td>{record.tenantName}</td> : null}
                  <td>{record.documentNumber}</td>
                  <td className="alimentacion-cell-name">
                    <strong>{record.fullName}</strong>
                  </td>
                  <td>{record.deliveryDate}</td>
                  <td>{record.categoriaName}</td>
                  <td className="acta-entrega-cell-description" title={record.description}>
                    {record.description}
                  </td>
                  <td>
                    <div className="alimentacion-table-row-actions">
                      {canManage ? (
                        <button
                          className="alimentacion-row-action"
                          type="button"
                          aria-label={`Editar acta de ${record.fullName}`}
                          data-tooltip="Editar"
                          onClick={() => onOpenEdit(record.id)}
                        >
                          <Pencil aria-hidden="true" />
                        </button>
                      ) : null}
                      {record.canDelete ? (
                        <button
                          className="alimentacion-row-action alimentacion-row-action--danger"
                          type="button"
                          aria-label={`Eliminar acta de ${record.fullName}`}
                          data-tooltip="Eliminar"
                          onClick={() => onDeleteRecords({ recordIds: [record.id] })}
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
