import {
  type ActaEntregaAdultoOption,
  type ActaEntregaCategoriaOption,
  type ActaEntregaTenantOption,
  type CreateActaEntregaBatchRequest,
} from "@cuidarte/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search, Trash2, UsersRound } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";

import { resolveActaEntregaApiError, getTodayDateInputValue } from "../lib/acta-entrega-formatters";
import { useActaEntregaAdultosMayoresOptionsQuery } from "../model/acta-entrega-queries";
import {
  type ActaEntregaBatchFormValues,
  actaEntregaBatchFormSchema,
  createDefaultActaEntregaBatchFormValues,
  toCreateActaEntregaBatchRequest,
} from "../schemas/acta-entrega-form.schema";
import { ActaEntregaFieldGroup } from "./acta-entrega-field-group";

import "../acta-entrega.css";

type ActaEntregaBatchFormProps = {
  categoriaOptions: ActaEntregaCategoriaOption[];
  categoriasLoaded: boolean;
  error: string | null;
  isPending: boolean;
  isTenantOptionsLoading: boolean;
  selectedTenantId: string;
  shouldSelectTenant: boolean;
  tenantOptions: ActaEntregaTenantOption[];
  onCancel: () => void;
  onSubmit: (request: CreateActaEntregaBatchRequest) => void;
  onTenantChange: (tenantId: string) => void;
};

export function ActaEntregaBatchForm({
  categoriaOptions,
  categoriasLoaded,
  error,
  isPending,
  isTenantOptionsLoading,
  onCancel,
  onSubmit,
  onTenantChange,
  selectedTenantId,
  shouldSelectTenant,
  tenantOptions,
}: ActaEntregaBatchFormProps) {
  const [adultoSearch, setAdultoSearch] = useState("");
  const [selectedAdultoSearch, setSelectedAdultoSearch] = useState("");
  const [selectedAdultos, setSelectedAdultos] = useState<ActaEntregaAdultoOption[]>([]);
  const [selectedAdultosError, setSelectedAdultosError] = useState<string | null>(null);
  const deferredAdultoSearch = useDeferredValue(adultoSearch.trim());
  const deferredSelectedSearch = useDeferredValue(selectedAdultoSearch.trim());
  const form = useForm<ActaEntregaBatchFormValues>({
    resolver: zodResolver(actaEntregaBatchFormSchema) as Resolver<ActaEntregaBatchFormValues>,
    defaultValues: createDefaultActaEntregaBatchFormValues(getTodayDateInputValue()),
    mode: "onBlur",
  });
  const { setError, setValue, watch } = form;
  const deliveryDate = watch("deliveryDate");
  const tenantIdParam = selectedTenantId.trim() === "" ? null : selectedTenantId;
  const isDateValid = /^\d{4}-\d{2}-\d{2}$/.test(deliveryDate);
  const canSearchAdults = isDateValid && (!shouldSelectTenant || selectedTenantId.trim() !== "");
  const suggestionsQuery = useActaEntregaAdultosMayoresOptionsQuery(
    { search: deferredAdultoSearch, deliveryDate, limit: "suggestions", tenantId: tenantIdParam },
    canSearchAdults && deferredAdultoSearch !== "",
  );
  const allAdultosQuery = useActaEntregaAdultosMayoresOptionsQuery(
    { search: "", deliveryDate, limit: "all", tenantId: tenantIdParam },
    false,
  );
  const suggestionOptions = (suggestionsQuery.data?.adultosMayores ?? []).filter(
    (adulto) => !selectedAdultos.some((selected) => selected.id === adulto.id),
  );
  const filteredSelected = useMemo(() => {
    const search = normalizeSearchValue(deferredSelectedSearch);

    if (search === "") {
      return selectedAdultos;
    }

    return selectedAdultos.filter((adulto) =>
      [adulto.fullName, adulto.documentNumber].some((value) =>
        normalizeSearchValue(value).includes(search),
      ),
    );
  }, [deferredSelectedSearch, selectedAdultos]);

  useEffect(() => {
    setValue("tenantId", selectedTenantId, { shouldDirty: false });
  }, [selectedTenantId, setValue]);

  useEffect(() => {
    if (!shouldSelectTenant || selectedTenantId.trim() === "") {
      return;
    }

    setSelectedAdultos((current) =>
      current.filter((adulto) => adulto.tenantId === selectedTenantId),
    );
  }, [selectedTenantId, shouldSelectTenant]);

  // The program membership depends on the delivery date, so a date change invalidates the list.
  useEffect(() => {
    setSelectedAdultos((current) => (current.length === 0 ? current : []));
  }, [deliveryDate]);

  function getError(field: keyof ActaEntregaBatchFormValues): string | undefined {
    const message = form.formState.errors[field]?.message;

    return typeof message === "string" ? message : undefined;
  }

  function addAdulto(adulto: ActaEntregaAdultoOption) {
    setSelectedAdultos((current) =>
      current.some((selected) => selected.id === adulto.id) ? current : [...current, adulto],
    );
    setSelectedAdultosError(null);
    setAdultoSearch("");
  }

  async function addAllAdultos() {
    if (!canSearchAdults) {
      toast.warning(
        shouldSelectTenant && selectedTenantId.trim() === ""
          ? "Selecciona un centro antes de agregar todos los adultos mayores."
          : "Selecciona una fecha antes de agregar todos los adultos mayores.",
      );
      return;
    }

    const result = await allAdultosQuery.refetch();

    if (result.error !== null || result.data === undefined) {
      toast.error(
        resolveActaEntregaApiError(result.error) ??
          "No fue posible cargar los adultos mayores del centro.",
      );
      return;
    }

    const adultos = result.data.adultosMayores;

    setSelectedAdultos((current) => {
      const selectedIds = new Set(current.map((adulto) => adulto.id));
      const newAdultos = adultos.filter((adulto) => !selectedIds.has(adulto.id));

      return newAdultos.length === 0 ? current : [...current, ...newAdultos];
    });
    setSelectedAdultosError(null);
    setAdultoSearch("");

    if (adultos.length === 0) {
      toast.info("No hay adultos mayores activos en el programa para la fecha seleccionada.");
    }
  }

  function removeAdulto(adultoId: string) {
    setSelectedAdultos((current) => current.filter((adulto) => adulto.id !== adultoId));
  }

  const hasNoCategorias = categoriasLoaded && categoriaOptions.length === 0;

  return (
    <form
      className="alimentacion-form"
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit((values) => {
          if (shouldSelectTenant && values.tenantId.trim() === "") {
            setError("tenantId", { type: "manual", message: "Selecciona un centro." });
            return;
          }

          if (selectedAdultos.length === 0) {
            setSelectedAdultosError("Agrega mínimo un adulto mayor para guardar el acta.");
            return;
          }

          onSubmit(toCreateActaEntregaBatchRequest(values, selectedAdultos));
        })(event);
      }}
    >
      <section className="alimentacion-form-shell">
        <aside className="alimentacion-form-summary">
          <div className="alimentacion-form-summary__metric">
            <span className="eyebrow">Actas por crear</span>
            <strong>{selectedAdultos.length}</strong>
            <small>Una por adulto mayor</small>
          </div>
        </aside>

        <section className="alimentacion-form-panel">
          <div className="alimentacion-form-grid">
            {shouldSelectTenant ? (
              <ActaEntregaFieldGroup label="Centro" error={getError("tenantId")}>
                <select
                  aria-invalid={getError("tenantId") === undefined ? "false" : "true"}
                  disabled={isTenantOptionsLoading}
                  {...form.register("tenantId", {
                    onChange: (event) => {
                      setValue("categoriaId", "");
                      onTenantChange(String(event.target.value));
                    },
                  })}
                >
                  <option value="">Seleccionar centro</option>
                  {tenantOptions.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.name}
                    </option>
                  ))}
                </select>
              </ActaEntregaFieldGroup>
            ) : null}

            <ActaEntregaFieldGroup label="Fecha de entrega" error={getError("deliveryDate")}>
              <input
                type="date"
                aria-invalid={getError("deliveryDate") === undefined ? "false" : "true"}
                {...form.register("deliveryDate")}
              />
            </ActaEntregaFieldGroup>

            <ActaEntregaFieldGroup
              label="Categoría"
              error={getError("categoriaId")}
              hint={hasNoCategorias ? "No hay categorías activas. Créalas en Ajustes." : undefined}
            >
              <select
                aria-invalid={getError("categoriaId") === undefined ? "false" : "true"}
                {...form.register("categoriaId")}
              >
                <option value="">Seleccionar categoría</option>
                {categoriaOptions.map((categoria) => (
                  <option key={categoria.id} value={categoria.id}>
                    {categoria.name}
                  </option>
                ))}
              </select>
            </ActaEntregaFieldGroup>

            <div className="acta-entrega-form-field--wide">
              <ActaEntregaFieldGroup label="Descripción" error={getError("description")}>
                <textarea
                  rows={4}
                  maxLength={2000}
                  placeholder="Describe lo que se entregó"
                  aria-invalid={getError("description") === undefined ? "false" : "true"}
                  {...form.register("description")}
                />
              </ActaEntregaFieldGroup>
            </div>
          </div>
        </section>
      </section>

      <section className="alimentacion-form-panel">
        <div className="alimentacion-form-panel__header">
          <div>
            <h2>Agregar adultos mayores</h2>
            <p className="muted-copy">
              Busca por nombre o documento. Solo aparecen adultos mayores activos en el programa en
              la fecha de entrega.
            </p>
          </div>
          <div className="alimentacion-add-adults-actions">
            <span>{selectedAdultos.length} ADULTOS</span>
            <button
              className="alimentacion-soft-action"
              type="button"
              aria-disabled={!canSearchAdults}
              disabled={allAdultosQuery.isFetching}
              title={
                canSearchAdults
                  ? "Agregar todos los adultos mayores disponibles"
                  : "Selecciona un centro y una fecha"
              }
              onClick={() => {
                void addAllAdultos();
              }}
            >
              <UsersRound aria-hidden="true" />
              <span>{allAdultosQuery.isFetching ? "Agregando..." : "Agregar todos"}</span>
            </button>
          </div>
        </div>

        <label className="alimentacion-search-input">
          <Search aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar por nombre o documento"
            placeholder="Buscar por nombre o documento"
            value={adultoSearch}
            onChange={(event) => setAdultoSearch(event.target.value)}
          />
        </label>

        {suggestionsQuery.isError ? (
          <p className="form-error" role="alert">
            {resolveActaEntregaApiError(suggestionsQuery.error)}
          </p>
        ) : null}

        {!canSearchAdults ? (
          <div className="alimentacion-empty-state">
            <p>
              {shouldSelectTenant && selectedTenantId.trim() === ""
                ? "Selecciona un centro para comenzar a buscar adultos mayores."
                : "Selecciona una fecha para comenzar a buscar adultos mayores."}
            </p>
          </div>
        ) : deferredAdultoSearch === "" ? (
          <div className="alimentacion-empty-state">
            <p>Escribe un nombre o documento para buscar adultos mayores.</p>
          </div>
        ) : suggestionsQuery.isFetching ? (
          <div className="alimentacion-empty-state" aria-live="polite">
            <p>Buscando adultos mayores...</p>
          </div>
        ) : suggestionOptions.length === 0 ? (
          <div className="alimentacion-empty-state">
            <p>No encontramos adultos mayores disponibles con ese criterio.</p>
          </div>
        ) : (
          <div className="alimentacion-suggestions">
            {suggestionOptions.map((adulto) => (
              <button
                key={adulto.id}
                className="alimentacion-suggestion"
                type="button"
                onClick={() => addAdulto(adulto)}
              >
                <UsersRound aria-hidden="true" />
                <strong>{adulto.fullName}</strong>
                <small>{adulto.documentNumber}</small>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="alimentacion-form-panel">
        <div className="alimentacion-form-panel__header">
          <div>
            <h2>Adultos seleccionados</h2>
          </div>
        </div>

        {selectedAdultosError !== null ? (
          <p className="form-error" role="alert">
            {selectedAdultosError}
          </p>
        ) : null}

        <label className="alimentacion-search-input alimentacion-selected-search-input">
          <Search aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar adulto mayor agregado para quitarlo"
            placeholder="Buscar agregado por nombre o documento para quitarlo"
            value={selectedAdultoSearch}
            onChange={(event) => setSelectedAdultoSearch(event.target.value)}
          />
        </label>

        <div className="alimentacion-batch-table-wrap">
          <table className="alimentacion-batch-table">
            <thead>
              <tr>
                <th scope="col">Documento</th>
                <th scope="col">Nombre</th>
                <th scope="col">Acción</th>
              </tr>
            </thead>
            <tbody>
              {selectedAdultos.length === 0 ? (
                <tr>
                  <td colSpan={3}>Aún no has agregado adultos mayores al acta.</td>
                </tr>
              ) : filteredSelected.length === 0 ? (
                <tr>
                  <td colSpan={3}>
                    No hay adultos mayores agregados que coincidan con la búsqueda.
                  </td>
                </tr>
              ) : (
                filteredSelected.map((adulto) => (
                  <tr key={adulto.id}>
                    <td>{adulto.documentNumber}</td>
                    <td>
                      <strong>{adulto.fullName}</strong>
                    </td>
                    <td>
                      <div className="alimentacion-batch-row-actions">
                        <button
                          className="alimentacion-row-action alimentacion-row-action--danger"
                          type="button"
                          aria-label={`Quitar ${adulto.fullName}`}
                          data-tooltip="Quitar"
                          onClick={() => removeAdulto(adulto.id)}
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {error !== null ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="alimentacion-form-actions">
        <button className="outline-action" type="button" onClick={onCancel}>
          Cancelar
        </button>
        <button
          className="primary-action"
          type="submit"
          aria-label="Guardar acta de entrega"
          disabled={isPending}
        >
          {isPending ? "Guardando..." : `Guardar ${selectedAdultos.length} actas`}
        </button>
      </div>

      {selectedAdultos.length >= 4 ? (
        <div className="alimentacion-floating-actions" role="region" aria-label="Acciones del acta">
          <span>{selectedAdultos.length} adultos</span>
          <div>
            <button
              className="alimentacion-floating-actions__cancel"
              type="button"
              onClick={onCancel}
            >
              Cancelar
            </button>
            <button
              className="alimentacion-floating-actions__save"
              type="submit"
              aria-label="Guardar acta de entrega"
              disabled={isPending}
            >
              {isPending ? "Guardando..." : `Guardar ${selectedAdultos.length} actas`}
            </button>
          </div>
        </div>
      ) : null}
    </form>
  );
}

function normalizeSearchValue(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}
