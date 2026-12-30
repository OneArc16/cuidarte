import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type AuthUser } from "@cuidarte/contracts";

import {
  canAccessActaEntrega,
  canDeleteActaEntrega,
  canExportActaEntrega,
  canManageActaEntrega,
  resolveActaEntregaScope,
  resolveActaEntregaTenantForCreate,
} from "./actas-entrega.policy";

const tenantId = "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054";

const directorUser: AuthUser = {
  id: "7b820700-fd7d-4b2e-9d61-2e4bca413c8a",
  tenantId,
  email: "director@centro-demo.test",
  fullName: "Director Centro Demo",
  role: "director",
  passwordSetByAdmin: true,
};
const adminUser: AuthUser = { ...directorUser, role: "admin" };
const auditorUser: AuthUser = { ...directorUser, role: "auditor" };
const medicoUser: AuthUser = { ...directorUser, role: "medico" };
const superAdminUser: AuthUser = { ...directorUser, tenantId: null, role: "super_admin" };

describe("acta de entrega policy", () => {
  it("falls back to roles when permissions are not loaded", () => {
    assert.equal(canAccessActaEntrega(auditorUser), false);
    assert.equal(canAccessActaEntrega(directorUser), true);
    assert.equal(canAccessActaEntrega(medicoUser), false);
    assert.equal(canManageActaEntrega(adminUser), true);
    assert.equal(canManageActaEntrega(directorUser), true);
    assert.equal(canManageActaEntrega(auditorUser), false);
    assert.equal(canDeleteActaEntrega(directorUser), true);
    assert.equal(canDeleteActaEntrega(auditorUser), false);
  });

  it("uses actas_entrega permissions when present", () => {
    const viewer: AuthUser = { ...medicoUser, permissions: ["actas_entrega.view"] };
    const creator: AuthUser = { ...medicoUser, permissions: ["actas_entrega.create"] };
    const editor: AuthUser = { ...medicoUser, permissions: ["actas_entrega.edit"] };
    const deleter: AuthUser = { ...medicoUser, permissions: ["actas_entrega.delete"] };

    assert.equal(canAccessActaEntrega(viewer), true);
    assert.equal(canManageActaEntrega(viewer), false);
    assert.equal(canManageActaEntrega(creator), true);
    assert.equal(canManageActaEntrega(editor), true);
    assert.equal(canDeleteActaEntrega(viewer), false);
    assert.equal(canDeleteActaEntrega(deleter), true);
    assert.equal(
      canAccessActaEntrega({ ...medicoUser, permissions: ["alimentacion.view"] }),
      false,
    );
  });

  it("scopes by tenant and keeps super admin global", () => {
    assert.deepEqual(resolveActaEntregaScope(superAdminUser), { type: "all" });
    assert.deepEqual(resolveActaEntregaScope(directorUser), { type: "tenant", tenantId });
    assert.equal(resolveActaEntregaScope(auditorUser), null);
    assert.equal(resolveActaEntregaScope({ ...directorUser, tenantId: null }), null);
    assert.equal(resolveActaEntregaScope(medicoUser), null);
  });

  it("resolves the tenant for creation", () => {
    const otherTenant = "a3a9a0c8-3a8c-4a63-b7a2-9a2a1a8d7a11";

    assert.equal(resolveActaEntregaTenantForCreate(superAdminUser, otherTenant), otherTenant);
    assert.equal(resolveActaEntregaTenantForCreate(adminUser, otherTenant), tenantId);
    assert.equal(resolveActaEntregaTenantForCreate(auditorUser, null), null);
  });

  it("gates export by permission or editor role fallback", () => {
    assert.equal(canExportActaEntrega(directorUser), true);
    assert.equal(canExportActaEntrega(adminUser), true);
    assert.equal(canExportActaEntrega(auditorUser), false);
    assert.equal(
      canExportActaEntrega({ ...medicoUser, permissions: ["actas_entrega.export"] }),
      true,
    );
    assert.equal(
      canExportActaEntrega({ ...adminUser, permissions: ["actas_entrega.view"] }),
      false,
    );
  });
});
