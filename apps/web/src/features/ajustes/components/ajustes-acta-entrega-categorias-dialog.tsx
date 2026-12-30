import { type AuthUser } from "@cuidarte/contracts";
import { Check, ClipboardList, Pencil, Plus, Power, PowerOff, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  useActaEntregaCategoriasQuery,
  useCreateActaEntregaCategoriaMutation,
  useUpdateActaEntregaCategoriaMutation,
  useUpdateActaEntregaCategoriaStatusMutation,
} from "@/features/acta-entrega-categorias/model/acta-entrega-categorias-queries";
import { resolveActividadesGrupalesApiError } from "@/features/actividades-grupales/lib/actividades-grupales-formatters";
import { useActividadGrupalTenantOptionsQuery } from "@/features/actividades-grupales/model/actividades-grupales-queries";

type AjustesActaEntregaCategoriasDialogProps = {
  user: AuthUser;
  onClose: () => void;
};

export function AjustesActaEntregaCategoriasDialog({
  user,
  onClose,
}: AjustesActaEntregaCategoriasDialogProps) {
  const shouldSelectTenant = user.role === "super_admin";
  const [selectedTenantId, setSelectedTenantId] = useState("");
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const tenantId = shouldSelectTenant
    ? selectedTenantId === ""
      ? null
      : selectedTenantId
    : user.tenantId;
  const tenantOptionsQuery = useActividadGrupalTenantOptionsQuery(shouldSelectTenant);
  const categoriasQuery = useActaEntregaCategoriasQuery(
    { tenantId, includeInactive: true },
    tenantId !== null,
  );
  const createMutation = useCreateActaEntregaCategoriaMutation();
  const updateMutation = useUpdateActaEntregaCategoriaMutation();
  const statusMutation = useUpdateActaEntregaCategoriaStatusMutation();
  const categorias = categoriasQuery.data?.categorias ?? [];
  const error =
    resolveActividadesGrupalesApiError(tenantOptionsQuery.error) ??
    resolveActividadesGrupalesApiError(categoriasQuery.error) ??
    resolveActividadesGrupalesApiError(createMutation.error) ??
    resolveActividadesGrupalesApiError(updateMutation.error) ??
    resolveActividadesGrupalesApiError(statusMutation.error);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function createCategoria() {
    const name = newName.trim();
    if (name === "" || tenantId === null) return;

    createMutation.mutate(
      { tenantId: shouldSelectTenant ? tenantId : null, name },
      {
        onSuccess: () => {
          setNewName("");
          toast.success("Categoría creada.");
        },
      },
    );
  }

  function saveCategoria(id: string) {
    const name = editingName.trim();
    if (name === "") return;

    updateMutation.mutate(
      { id, payload: { name } },
      {
        onSuccess: () => {
          setEditingId(null);
          setEditingName("");
          toast.success("Categoría actualizada.");
        },
      },
    );
  }

  function setCategoriaStatus(id: string, isActive: boolean) {
    statusMutation.mutate(
      { id, payload: { isActive } },
      {
        onSuccess: () => toast.success(isActive ? "Categoría activada." : "Categoría desactivada."),
      },
    );
  }

  return (
    <div className="ajustes-equipos-dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="ajustes-equipos-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ajustes-acta-categorias-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="ajustes-equipos-dialog__header">
          <div>
            <span className="ajustes-equipos-dialog__eyebrow">
              <ClipboardList aria-hidden="true" /> Actas de entrega
            </span>
            <h2 id="ajustes-acta-categorias-title">Categorías de actas de entrega</h2>
            <p>Define las categorías que se pueden elegir al crear un acta de entrega.</p>
          </div>
          <button
            type="button"
            className="ajustes-equipos-dialog__close"
            aria-label="Cerrar"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="ajustes-equipos-dialog__body">
          {shouldSelectTenant ? (
            <label className="ajustes-equipos-dialog__tenant">
              <span>Centro</span>
              <select
                value={selectedTenantId}
                disabled={tenantOptionsQuery.isLoading}
                onChange={(event) => {
                  setSelectedTenantId(event.target.value);
                  setEditingId(null);
                }}
              >
                <option value="">Seleccionar centro</option>
                {(tenantOptionsQuery.data?.tenants ?? []).map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <form
            className="ajustes-equipos-dialog__create"
            onSubmit={(event) => {
              event.preventDefault();
              createCategoria();
            }}
          >
            <label>
              <span>Nueva categoría</span>
              <input
                value={newName}
                maxLength={120}
                placeholder="Ej. Kit de aseo"
                onChange={(event) => setNewName(event.target.value)}
              />
            </label>
            <button
              className="ajustes-equipos-dialog__create-button"
              type="submit"
              aria-label="Crear categoría"
              title="Crear categoría"
              disabled={newName.trim() === "" || tenantId === null || createMutation.isPending}
            >
              <Plus aria-hidden="true" />
            </button>
          </form>

          {error !== null ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          {categoriasQuery.isLoading ? (
            <p className="ajustes-equipos-dialog__muted">Cargando categorías...</p>
          ) : null}
          {tenantId !== null && !categoriasQuery.isLoading && categorias.length === 0 ? (
            <p className="ajustes-equipos-dialog__muted">Aún no hay categorías creadas.</p>
          ) : null}

          <ul className="ajustes-equipos-dialog__list">
            {categorias.map((categoria) => {
              const isEditing = editingId === categoria.id;

              return (
                <li key={categoria.id}>
                  {isEditing ? (
                    <form
                      className="ajustes-equipos-dialog__edit-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        saveCategoria(categoria.id);
                      }}
                    >
                      <input
                        aria-label={`Nombre de ${categoria.name}`}
                        value={editingName}
                        maxLength={120}
                        autoFocus
                        onChange={(event) => setEditingName(event.target.value)}
                      />
                      <button
                        type="submit"
                        aria-label={`Guardar ${categoria.name}`}
                        disabled={updateMutation.isPending}
                      >
                        <Check aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Cancelar edición de ${categoria.name}`}
                        onClick={() => setEditingId(null)}
                      >
                        <X aria-hidden="true" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <div
                        className={`ajustes-equipos-dialog__team-name${
                          categoria.isActive ? "" : " ajustes-equipos-dialog__team-name--inactive"
                        }`}
                      >
                        <strong>{categoria.name}</strong>
                        {!categoria.isActive ? <span>Inactiva</span> : null}
                      </div>
                      <div className="ajustes-equipos-dialog__actions">
                        <button
                          type="button"
                          aria-label={`${categoria.isActive ? "Desactivar" : "Activar"} ${categoria.name}`}
                          title={categoria.isActive ? "Desactivar categoría" : "Activar categoría"}
                          disabled={statusMutation.isPending}
                          onClick={() => setCategoriaStatus(categoria.id, !categoria.isActive)}
                        >
                          {categoria.isActive ? (
                            <PowerOff aria-hidden="true" />
                          ) : (
                            <Power aria-hidden="true" />
                          )}
                          {categoria.isActive ? "Desactivar" : "Activar"}
                        </button>
                        <button
                          type="button"
                          aria-label={`Editar ${categoria.name}`}
                          onClick={() => {
                            setEditingId(categoria.id);
                            setEditingName(categoria.name);
                          }}
                        >
                          <Pencil aria-hidden="true" /> Editar
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
