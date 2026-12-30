import {
  ACTA_ENTREGA_DESCRIPTION_MAX_LENGTH,
  type ActaEntregaAdultoOption,
  type ActaEntregaDetail,
  type CreateActaEntregaBatchRequest,
  type UpdateActaEntregaRequest,
  createActaEntregaBatchRequestSchema,
  updateActaEntregaRequestSchema,
} from "@cuidarte/contracts";
import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Selecciona la fecha de entrega.");
const descriptionSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z
      .string()
      .min(1, "Describe lo que se entregó.")
      .max(
        ACTA_ENTREGA_DESCRIPTION_MAX_LENGTH,
        `Máximo ${ACTA_ENTREGA_DESCRIPTION_MAX_LENGTH} caracteres.`,
      ),
  );

export const actaEntregaBatchFormSchema = z.object({
  tenantId: z.string().trim(),
  categoriaId: z.string().min(1, "Selecciona una categoría."),
  deliveryDate: dateSchema,
  description: descriptionSchema,
});

export type ActaEntregaBatchFormValues = {
  tenantId: string;
  categoriaId: string;
  deliveryDate: string;
  description: string;
};

export function createDefaultActaEntregaBatchFormValues(today: string): ActaEntregaBatchFormValues {
  return { tenantId: "", categoriaId: "", deliveryDate: today, description: "" };
}

export function toCreateActaEntregaBatchRequest(
  values: ActaEntregaBatchFormValues,
  adultos: ActaEntregaAdultoOption[],
): CreateActaEntregaBatchRequest {
  return createActaEntregaBatchRequestSchema.parse({
    tenantId: values.tenantId.trim() === "" ? null : values.tenantId,
    categoriaId: values.categoriaId,
    deliveryDate: values.deliveryDate,
    description: values.description,
    adultoMayorIds: adultos.map((adulto) => adulto.id),
  });
}

export const actaEntregaRecordFormSchema = z.object({
  categoriaId: z.string().min(1, "Selecciona una categoría."),
  deliveryDate: dateSchema,
  description: descriptionSchema,
});

export type ActaEntregaRecordFormValues = UpdateActaEntregaRequest;

export function createDefaultActaEntregaRecordFormValues(
  record: ActaEntregaDetail,
): ActaEntregaRecordFormValues {
  return {
    categoriaId: record.categoriaId,
    deliveryDate: record.deliveryDate,
    description: record.description,
  };
}

export function toUpdateActaEntregaRequest(
  values: ActaEntregaRecordFormValues,
): UpdateActaEntregaRequest {
  return updateActaEntregaRequestSchema.parse(values);
}
