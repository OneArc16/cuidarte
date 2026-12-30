import {
  actaEntregaAccessRoleValues,
  actaEntregaEditorRoleValues,
  hasUserPermission,
  type AuthUser,
} from "@cuidarte/contracts";

const ACCESS_ROLES: ReadonlySet<AuthUser["role"]> = new Set(actaEntregaAccessRoleValues);
const EDITOR_ROLES: ReadonlySet<AuthUser["role"]> = new Set(actaEntregaEditorRoleValues);

type PolicyUser = Pick<AuthUser, "role" | "permissions">;

export function canViewActaEntregaCategorias(user: PolicyUser): boolean {
  return user.permissions === undefined
    ? ACCESS_ROLES.has(user.role)
    : hasUserPermission(user, "actas_entrega.view") || canManageActaEntregaCategorias(user);
}

export function canManageActaEntregaCategorias(user: PolicyUser): boolean {
  return user.permissions === undefined
    ? EDITOR_ROLES.has(user.role)
    : hasUserPermission(user, "actas_entrega.create") ||
        hasUserPermission(user, "actas_entrega.edit");
}

export function resolveActaEntregaCategoriaTenantId(
  user: Pick<AuthUser, "role" | "tenantId">,
  requestedTenantId: string | null,
): string | null {
  if (user.role === "super_admin") {
    return requestedTenantId;
  }

  return user.tenantId;
}
