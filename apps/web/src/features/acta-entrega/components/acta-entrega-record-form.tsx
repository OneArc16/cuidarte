import {
  type ActaEntregaCategoriaOption,
  type ActaEntregaDetail,
  type UpdateActaEntregaRequest,
} from "@cuidarte/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save, X } from "lucide-react";
import { useEffect } from "react";
import { type Resolver, useForm } from "react-hook-form";

import {
  type ActaEntregaRecordFormValues,
  actaEntregaRecordFormSchema,
  createDefaultActaEntregaRecordFormValues,
  toUpdateActaEntregaRequest,
} from "../schemas/acta-entrega-form.schema";
import { ActaEntregaFieldGroup } from "./acta-entrega-field-group";

import "../acta-entrega.css";

type ActaEntregaRecordFormProps = {
  categorias: ActaEntregaCategoriaOption[];
  error: string | null;
  isPending: boolean;
  record: ActaEntregaDetail;
  onCancel: () => void;
  onSubmit: (request: UpdateActaEntregaRequest) => void;
};

export function ActaEntregaRecordForm({
  categorias,
  error,
  isPending,
  onCancel,
  onSubmit,
  record,
}: ActaEntregaRecordFormProps) {
  const form = useForm<ActaEntregaRecordFormValues>({
    resolver: zodResolver(actaEntregaRecordFormSchema) as Resolver<ActaEntregaRecordFormValues>,
    defaultValues: createDefaultActaEntregaRecordFormValues(record),
    mode: "onBlur",
  });
  const hasCurrentCategoria = categorias.some((categoria) => categoria.id === record.categoriaId);

  useEffect(() => {
    form.reset(createDefaultActaEntregaRecordFormValues(record));
  }, [form, record]);

  function getError(field: keyof ActaEntregaRecordFormValues): string | undefined {
    const message = form.formState.errors[field]?.message;

    return typeof message === "string" ? message : undefined;
  }

  return (
    <form
      className="alimentacion-form"
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit((values) => onSubmit(toUpdateActaEntregaRequest(values)))(event);
      }}
    >
      <section className="alimentacion-form-shell">
        <aside className="alimentacion-form-summary">
          <div className="alimentacion-form-summary__metric">
            <span className="eyebrow">Adulto mayor</span>
            <strong>{record.fullName}</strong>
            <small>{record.documentNumber}</small>
          </div>
        </aside>

        <section className="alimentacion-form-panel">
          <div className="alimentacion-form-grid">
            <ActaEntregaFieldGroup label="Centro">
              <input type="text" value={record.tenantName} readOnly disabled />
            </ActaEntregaFieldGroup>

            <ActaEntregaFieldGroup label="Fecha de entrega" error={getError("deliveryDate")}>
              <input
                type="date"
                aria-invalid={getError("deliveryDate") === undefined ? "false" : "true"}
                {...form.register("deliveryDate")}
              />
            </ActaEntregaFieldGroup>

            <ActaEntregaFieldGroup label="Categoría" error={getError("categoriaId")}>
              <select
                aria-invalid={getError("categoriaId") === undefined ? "false" : "true"}
                {...form.register("categoriaId")}
              >
                {hasCurrentCategoria ? null : (
                  <option value={record.categoriaId}>{record.categoriaName}</option>
                )}
                {categorias.map((categoria) => (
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
                  placeholder="Describe lo que se entregó"
                  aria-invalid={getError("description") === undefined ? "false" : "true"}
                  {...form.register("description")}
                />
              </ActaEntregaFieldGroup>
            </div>
          </div>
        </section>
      </section>

      {error !== null ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="alimentacion-form-actions">
        <button
          className="outline-action alimentacion-form-action alimentacion-form-action--cancel"
          type="button"
          onClick={onCancel}
        >
          <X aria-hidden="true" />
          Cancelar
        </button>
        <button
          className="primary-action alimentacion-form-action alimentacion-form-action--save"
          type="submit"
          aria-label="Guardar cambios"
          data-tooltip="Guardar"
          disabled={isPending}
        >
          <Save aria-hidden="true" />
          {isPending ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </form>
  );
}
