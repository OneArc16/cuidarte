import {
  type ActaEntregaAdultoOptionRecord,
  type ActaEntregaCategoriaRecord,
  type ActaEntregaRecord,
  type ActaEntregaTenantPdfProfileRecord,
  type ActaEntregaTenantOptionRecord,
  type CreateActaEntregaBatchCommand,
  type CreateActaEntregaExportAuditCommand,
  type DeleteActaEntregaCommand,
  type DeleteActasEntregaCommand,
  type FindActaEntregaAdultoMayorByIdQuery,
  type FindActaEntregaByIdQuery,
  type FindActasEntregaQuery,
  type SearchActaEntregaAdultosOptionsQuery,
  type UpdateActaEntregaCommand,
} from "./acta-entrega.types";

export const ACTA_ENTREGA_REPOSITORY = Symbol("ACTA_ENTREGA_REPOSITORY");

export type ActaEntregaRepository = {
  findMany(query: FindActasEntregaQuery): Promise<ActaEntregaRecord[]>;
  findById(query: FindActaEntregaByIdQuery): Promise<ActaEntregaRecord | null>;
  findTenantPdfProfiles(tenantIds: string[]): Promise<ActaEntregaTenantPdfProfileRecord[]>;
  findTenantOptions(): Promise<ActaEntregaTenantOptionRecord[]>;
  findActiveCategorias(tenantId: string): Promise<ActaEntregaCategoriaRecord[]>;
  findCategoriaById(
    tenantId: string,
    categoriaId: string,
  ): Promise<ActaEntregaCategoriaRecord | null>;
  searchAdultosMayoresOptions(
    query: SearchActaEntregaAdultosOptionsQuery,
  ): Promise<ActaEntregaAdultoOptionRecord[]>;
  findAdultosMayoresByIds(
    tenantId: string,
    adultoMayorIds: string[],
  ): Promise<ActaEntregaAdultoOptionRecord[]>;
  findAdultoMayorById(
    query: FindActaEntregaAdultoMayorByIdQuery,
  ): Promise<ActaEntregaAdultoOptionRecord | null>;
  createExportAudit(command: CreateActaEntregaExportAuditCommand): Promise<void>;
  createMany(command: CreateActaEntregaBatchCommand): Promise<number>;
  update(command: UpdateActaEntregaCommand): Promise<ActaEntregaRecord>;
  delete(command: DeleteActaEntregaCommand): Promise<ActaEntregaRecord | null>;
  deleteMany(command: DeleteActasEntregaCommand): Promise<ActaEntregaRecord[] | null>;
};
