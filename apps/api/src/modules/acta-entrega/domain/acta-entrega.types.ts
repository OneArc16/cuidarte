import { type AdultoMayorStatus } from "@cuidarte/contracts";

import { type AdultoMayorProgramPeriodRange } from "../../adultos-mayores/domain/adulto-mayor-program-policy";

export type ActaEntregaScope =
  | {
      type: "all";
    }
  | {
      type: "tenant";
      tenantId: string;
    };

export type FindActasEntregaQuery = {
  search: string | null;
  deliveryMonth: string | null;
  tenantId: string | null;
  scope: ActaEntregaScope;
};

export type FindActaEntregaByIdQuery = {
  id: string;
  scope: ActaEntregaScope;
};

export type SearchActaEntregaAdultosOptionsQuery = {
  tenantId: string;
  deliveryDate: string;
  search: string | null;
  limit: "suggestions" | "all";
};

export type FindActaEntregaAdultoMayorByIdQuery = {
  adultoMayorId: string;
  scope: ActaEntregaScope;
};

export type ActaEntregaTenantOptionRecord = {
  id: string;
  name: string;
};

export type ActaEntregaCategoriaRecord = {
  id: string;
  tenantId: string;
  name: string;
  isActive: boolean;
};

export type ActaEntregaAdultoOptionRecord = {
  id: string;
  tenantId: string;
  tenantName: string;
  documentNumber: string;
  fullName: string;
  status?: AdultoMayorStatus;
  deathDate?: string | null;
  programPeriods?: AdultoMayorProgramPeriodRange[];
};

export type ActaEntregaRecord = {
  id: string;
  tenantId: string;
  tenantName: string;
  adultoMayorId: string;
  documentNumber: string;
  fullName: string;
  categoriaId: string;
  categoriaName: string;
  deliveryDate: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateActaEntregaBatchCommand = {
  tenantId: string;
  actorUserId: string;
  categoriaId: string;
  deliveryDate: string;
  description: string;
  adultoMayorIds: string[];
};

export type UpdateActaEntregaCommand = {
  id: string;
  actorUserId: string;
  categoriaId: string;
  deliveryDate: string;
  description: string;
};

export type DeleteActaEntregaCommand = {
  id: string;
  actorUserId: string;
  scope: ActaEntregaScope;
};

export type DeleteActasEntregaCommand = {
  ids: string[];
  actorUserId: string;
  scope: ActaEntregaScope;
};

export type ActaEntregaTenantPdfProfileRecord = {
  id: string;
  name: string;
  city: string | null;
  department: string | null;
};

export type CreateActaEntregaExportAuditCommand = {
  actorUserId: string;
  targetTenantId: string | null;
  deliveryMonth: string | null;
  search: string | null;
  exportedCount: number;
  tenantIds: string[];
};
