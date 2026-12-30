import {
  actaEntregaAccessRoleValues,
  actaEntregaEditorRoleValues,
  hasUserPermission,
  type AuthUser,
} from "@cuidarte/contracts";

const ACTA_ENTREGA_ACCESS_ROLES: ReadonlySet<AuthUser["role"]> = new Set(
  actaEntregaAccessRoleValues,
);
const ACTA_ENTREGA_EDITOR_ROLES: ReadonlySet<AuthUser["role"]> = new Set(
  actaEntregaEditorRoleValues,
);

export function canOpenActaEntrega(user: Pick<AuthUser, "role" | "permissions">): boolean {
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

export function canExportActaEntrega(user: Pick<AuthUser, "role" | "permissions">): boolean {
  return user.permissions === undefined
    ? ACTA_ENTREGA_EDITOR_ROLES.has(user.role)
    : hasUserPermission(user, "actas_entrega.export");
}
