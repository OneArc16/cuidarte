export type ActaEntregaCategoriaRecord = {
  id: string;
  tenantId: string;
  name: string;
  normalizedName: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deactivatedAt: Date | null;
};

export type FindActaEntregaCategoriasQuery = {
  tenantId: string | null;
  includeInactive: boolean;
};

export type CreateActaEntregaCategoriaCommand = {
  tenantId: string;
  actorUserId: string;
  name: string;
  normalizedName: string;
};

export type UpdateActaEntregaCategoriaCommand = {
  id: string;
  actorUserId: string;
  name: string;
  normalizedName: string;
};

export type UpdateActaEntregaCategoriaStatusCommand = {
  id: string;
  actorUserId: string;
  isActive: boolean;
};
