import {
  actaEntregaAccessRoleValues,
  actaEntregaEditorRoleValues,
  hasUserPermission,
  type AuthUser,
} from "@cuidarte/contracts";

import { type ActaEntregaScope } from "./acta-entrega.types";

const ACTA_ENTREGA_ACCESS_ROLES: ReadonlySet<AuthUser["role"]> = new Set(
  actaEntregaAccessRoleValues,
);
const ACTA_ENTREGA_EDITOR_ROLES: ReadonlySet<AuthUser["role"]> = new Set(
  actaEntregaEditorRoleValues,
);

export function canAccessActaEntrega(user: Pick<AuthUser, "role" | "permissions">): boolean {
  return user.permissions === undefined
    ? ACTA_ENTREGA_ACCESS_ROLES.has(user.role)
    : hasUserPermission(user, "actas_entrega.view");
}

export function canManageActaEntrega(user: Pick<AuthUser, "role" | "permissions">): boolean {
  return user.permissions === undefined
    ? ACTA_ENTREGA_EDITOR_ROLES.has(user.role)
    : hasUserPermission(user, "actas_entrega.create") ||
        hasUserPermission(user, "actas_entrega.edit");
}

export function canDeleteActaEntrega(user: Pick<AuthUser, "role" | "permissions">): boolean {
  return user.permissions === undefined
    ? ACTA_ENTREGA_EDITOR_ROLES.has(user.role)
    : hasUserPermission(user, "actas_entrega.delete");
}

export function canExportActaEntrega(user: Pick<AuthUser, "role" | "permissions">): boolean {
  return user.permissions === undefined
    ? ACTA_ENTREGA_EDITOR_ROLES.has(user.role)
    : hasUserPermission(user, "actas_entrega.export");
}

export function resolveActaEntregaScope(user: AuthUser): ActaEntregaScope | null {
  if (!canAccessActaEntrega(user)) {
    return null;
  }

  if (user.role === "super_admin") {
    return { type: "all" };
  }

  if (user.tenantId === null) {
    return null;
  }

  return {
    type: "tenant",
    tenantId: user.tenantId,
  };
}

export function resolveActaEntregaTenantForCreate(
  user: AuthUser,
  requestedTenantId: string | null,
): string | null {
  if (!canManageActaEntrega(user)) {
    return null;
  }

  if (user.role === "super_admin") {
    return requestedTenantId;
  }

  return user.tenantId;
}
