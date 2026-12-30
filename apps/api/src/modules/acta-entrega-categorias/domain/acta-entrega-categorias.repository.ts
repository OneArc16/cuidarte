import {
  type ActaEntregaCategoriaRecord,
  type CreateActaEntregaCategoriaCommand,
  type FindActaEntregaCategoriasQuery,
  type UpdateActaEntregaCategoriaCommand,
  type UpdateActaEntregaCategoriaStatusCommand,
} from "./acta-entrega-categoria.types";

export const ACTA_ENTREGA_CATEGORIAS_REPOSITORY = Symbol("ACTA_ENTREGA_CATEGORIAS_REPOSITORY");

export type ActaEntregaCategoriasRepository = {
  findMany(query: FindActaEntregaCategoriasQuery): Promise<ActaEntregaCategoriaRecord[]>;
  findById(id: string): Promise<ActaEntregaCategoriaRecord | null>;
  findByTenantAndNormalizedName(
    tenantId: string,
    normalizedName: string,
  ): Promise<ActaEntregaCategoriaRecord | null>;
  create(command: CreateActaEntregaCategoriaCommand): Promise<ActaEntregaCategoriaRecord>;
  update(command: UpdateActaEntregaCategoriaCommand): Promise<ActaEntregaCategoriaRecord>;
  updateStatus(
    command: UpdateActaEntregaCategoriaStatusCommand,
  ): Promise<ActaEntregaCategoriaRecord>;
};
