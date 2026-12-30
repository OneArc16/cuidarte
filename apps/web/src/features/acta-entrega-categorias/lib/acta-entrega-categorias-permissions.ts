import { actaEntregaEditorRoleValues, hasUserPermission, type AuthUser } from "@cuidarte/contracts";

const EDITOR_ROLES: ReadonlySet<AuthUser["role"]> = new Set(actaEntregaEditorRoleValues);

export function canManageActaEntregaCategorias(
  user: Pick<AuthUser, "role" | "permissions">,
): boolean {
  return user.permissions === undefined
    ? EDITOR_ROLES.has(user.role)
    : hasUserPermission(user, "actas_entrega.create") ||
        hasUserPermission(user, "actas_entrega.edit");
}
