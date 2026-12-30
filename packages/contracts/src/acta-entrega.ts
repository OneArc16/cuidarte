import { z } from "zod";

import { type UserRole } from "./auth.js";

export const actaEntregaAccessRoleValues = [
  "super_admin",
  "admin",
  "auditor",
  "director",
] as const satisfies readonly UserRole[];

export const actaEntregaEditorRoleValues = [
  "super_admin",
  "admin",
  "director",
] as const satisfies readonly UserRole[];

export const ACTA_ENTREGA_DESCRIPTION_MAX_LENGTH = 2000;
export const ACTA_ENTREGA_CATEGORIA_NAME_MAX_LENGTH = 120;
export const ACTA_ENTREGA_MAX_BATCH_RECORDS = 10_000;

export const actaEntregaDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const actaEntregaDeliveryMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

function trimToNull(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmedValue = value.trim();

  return trimmedValue === "" ? null : trimmedValue;
}

const nullableInputSchema = z.union([z.string(), z.null(), z.undefined()]).transform(trimToNull);

const nullableSearchSchema = nullableInputSchema.pipe(z.string().max(120).nullable());
const nullableTenantIdSchema = nullableInputSchema.pipe(z.uuid().nullable());
const nullableMonthSchema = nullableInputSchema.pipe(actaEntregaDeliveryMonthSchema.nullable());

function requiredTextSchema(maxLength: number, requiredMessage: string) {
  return z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().min(1, requiredMessage).max(maxLength, `Máximo ${maxLength} caracteres.`));
}

const booleanQuerySchema = z
  .union([
    z.boolean(),
    z.literal("true"),
    z.literal("false"),
    z.literal(""),
    z.null(),
    z.undefined(),
  ])
  .transform((value) => value === true || value === "true");

// Categorías (managed in Ajustes)

export const actaEntregaCategoriaSchema = z.object({
  id: z.uuid(),
  tenantId: z.uuid(),
  name: z.string().min(1).max(ACTA_ENTREGA_CATEGORIA_NAME_MAX_LENGTH),
  isActive: z.boolean(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  deactivatedAt: z.string().min(1).nullable(),
});

export const actaEntregaCategoriasListQuerySchema = z.object({
  tenantId: nullableTenantIdSchema.optional().default(null),
  includeInactive: booleanQuerySchema.optional().default(false),
});

export const createActaEntregaCategoriaRequestSchema = z.object({
  tenantId: nullableTenantIdSchema.optional().default(null),
  name: requiredTextSchema(
    ACTA_ENTREGA_CATEGORIA_NAME_MAX_LENGTH,
    "Escribe el nombre de la categoría.",
  ),
});

export const updateActaEntregaCategoriaRequestSchema = z.object({
  name: requiredTextSchema(
    ACTA_ENTREGA_CATEGORIA_NAME_MAX_LENGTH,
    "Escribe el nombre de la categoría.",
  ),
});

export const updateActaEntregaCategoriaStatusRequestSchema = z.object({
  isActive: z.boolean(),
});

export const actaEntregaCategoriasListResponseSchema = z.object({
  categorias: z.array(actaEntregaCategoriaSchema),
});

export const actaEntregaCategoriaResponseSchema = z.object({
  categoria: actaEntregaCategoriaSchema,
});

// Actas de entrega

export const ACTA_ENTREGA_EXPORT_MAX_RECORDS = 3000;
export const ACTA_ENTREGA_EXPORT_EMPTY_MESSAGE = "No hay actas de entrega para descargar.";
export const ACTA_ENTREGA_EXPORT_TOO_MANY_MESSAGE =
  "Hay demasiadas actas para descargar a la vez. Filtra por mes o centro.";

export const actaEntregaListQuerySchema = z.object({
  search: nullableSearchSchema.optional().default(null),
  deliveryMonth: nullableMonthSchema.optional().default(null),
  tenantId: nullableTenantIdSchema.optional().default(null),
});

export const actaEntregaExportQuerySchema = actaEntregaListQuerySchema.extend({
  adultoMayorId: nullableInputSchema.pipe(z.uuid().nullable()).optional().default(null),
});

export const actaEntregaAdultoOptionsQuerySchema = z.object({
  search: nullableSearchSchema.optional().default(null),
  deliveryDate: actaEntregaDateSchema,
  limit: z.enum(["suggestions", "all"]).optional().default("suggestions"),
  tenantId: nullableTenantIdSchema.optional().default(null),
});

export const actaEntregaCategoriaOptionsQuerySchema = z.object({
  tenantId: nullableTenantIdSchema.optional().default(null),
});

export const actaEntregaTenantOptionSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
});

export const actaEntregaCategoriaOptionSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(ACTA_ENTREGA_CATEGORIA_NAME_MAX_LENGTH),
});

export const actaEntregaAdultoOptionSchema = z.object({
  id: z.uuid(),
  tenantId: z.uuid(),
  tenantName: z.string().min(1),
  documentNumber: z.string().min(1).max(80),
  fullName: z.string().min(1).max(180),
});

export const actaEntregaListItemSchema = z.object({
  id: z.uuid(),
  tenantId: z.uuid(),
  tenantName: z.string().min(1),
  adultoMayorId: z.uuid(),
  documentNumber: z.string().min(1).max(80),
  fullName: z.string().min(1).max(180),
  categoriaId: z.uuid(),
  categoriaName: z.string().min(1).max(ACTA_ENTREGA_CATEGORIA_NAME_MAX_LENGTH),
  deliveryDate: actaEntregaDateSchema,
  description: z.string().min(1).max(ACTA_ENTREGA_DESCRIPTION_MAX_LENGTH),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  canDelete: z.boolean().default(false),
});

export const actaEntregaDetailSchema = actaEntregaListItemSchema;

const actaEntregaDescriptionSchema = requiredTextSchema(
  ACTA_ENTREGA_DESCRIPTION_MAX_LENGTH,
  "Describe lo que se entregó.",
);

export const createActaEntregaBatchRequestSchema = z.object({
  tenantId: nullableTenantIdSchema.optional().default(null),
  categoriaId: z.uuid("Selecciona una categoría."),
  deliveryDate: actaEntregaDateSchema,
  description: actaEntregaDescriptionSchema,
  adultoMayorIds: z
    .array(z.uuid())
    .min(1, "Agrega mínimo un adulto mayor.")
    .max(ACTA_ENTREGA_MAX_BATCH_RECORDS)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "No repitas adultos mayores en la misma acta.",
    }),
});

export const updateActaEntregaRequestSchema = z.object({
  categoriaId: z.uuid("Selecciona una categoría."),
  deliveryDate: actaEntregaDateSchema,
  description: actaEntregaDescriptionSchema,
});

export const actaEntregaListResponseSchema = z.object({
  actas: z.array(actaEntregaListItemSchema),
});

export const actaEntregaTenantOptionsResponseSchema = z.object({
  tenants: z.array(actaEntregaTenantOptionSchema),
});

export const actaEntregaCategoriaOptionsResponseSchema = z.object({
  categorias: z.array(actaEntregaCategoriaOptionSchema),
});

export const actaEntregaAdultoOptionsResponseSchema = z.object({
  adultosMayores: z.array(actaEntregaAdultoOptionSchema),
});

export const createActaEntregaBatchResponseSchema = z.object({
  createdCount: z.number().int().min(1),
});

export const deleteActaEntregaResponseSchema = z.object({
  success: z.literal(true),
});

export const deleteActaEntregaRecordsRequestSchema = z.object({
  recordIds: z
    .array(z.uuid())
    .min(1, "Selecciona al menos un acta para eliminar.")
    .max(1000)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "No repitas actas en la eliminación.",
    }),
});

export const deleteActaEntregaRecordsResponseSchema = z.object({
  success: z.literal(true),
  deletedCount: z.number().int().positive(),
});

export type ActaEntregaCategoria = z.infer<typeof actaEntregaCategoriaSchema>;
export type ActaEntregaCategoriasListQuery = z.infer<typeof actaEntregaCategoriasListQuerySchema>;
export type CreateActaEntregaCategoriaRequest = z.infer<
  typeof createActaEntregaCategoriaRequestSchema
>;
export type UpdateActaEntregaCategoriaRequest = z.infer<
  typeof updateActaEntregaCategoriaRequestSchema
>;
export type UpdateActaEntregaCategoriaStatusRequest = z.infer<
  typeof updateActaEntregaCategoriaStatusRequestSchema
>;
export type ActaEntregaCategoriasListResponse = z.infer<
  typeof actaEntregaCategoriasListResponseSchema
>;
export type ActaEntregaCategoriaResponse = z.infer<typeof actaEntregaCategoriaResponseSchema>;
export type ActaEntregaListQuery = z.infer<typeof actaEntregaListQuerySchema>;
export type ActaEntregaExportQuery = Omit<
  z.infer<typeof actaEntregaExportQuerySchema>,
  "adultoMayorId"
> & {
  adultoMayorId?: string | null;
};
export type ActaEntregaAdultoOptionsQuery = z.infer<typeof actaEntregaAdultoOptionsQuerySchema>;
export type ActaEntregaCategoriaOptionsQuery = z.infer<
  typeof actaEntregaCategoriaOptionsQuerySchema
>;
export type ActaEntregaTenantOption = z.infer<typeof actaEntregaTenantOptionSchema>;
export type ActaEntregaCategoriaOption = z.infer<typeof actaEntregaCategoriaOptionSchema>;
export type ActaEntregaAdultoOption = z.infer<typeof actaEntregaAdultoOptionSchema>;
export type ActaEntregaListItem = z.infer<typeof actaEntregaListItemSchema>;
export type ActaEntregaDetail = z.infer<typeof actaEntregaDetailSchema>;
export type CreateActaEntregaBatchRequest = z.infer<typeof createActaEntregaBatchRequestSchema>;
export type UpdateActaEntregaRequest = z.infer<typeof updateActaEntregaRequestSchema>;
export type ActaEntregaListResponse = z.infer<typeof actaEntregaListResponseSchema>;
export type ActaEntregaTenantOptionsResponse = z.infer<
  typeof actaEntregaTenantOptionsResponseSchema
>;
export type ActaEntregaCategoriaOptionsResponse = z.infer<
  typeof actaEntregaCategoriaOptionsResponseSchema
>;
export type ActaEntregaAdultoOptionsResponse = z.infer<
  typeof actaEntregaAdultoOptionsResponseSchema
>;
export type CreateActaEntregaBatchResponse = z.infer<typeof createActaEntregaBatchResponseSchema>;
export type DeleteActaEntregaResponse = z.infer<typeof deleteActaEntregaResponseSchema>;
export type DeleteActaEntregaRecordsRequest = z.infer<typeof deleteActaEntregaRecordsRequestSchema>;
export type DeleteActaEntregaRecordsResponse = z.infer<
  typeof deleteActaEntregaRecordsResponseSchema
>;
