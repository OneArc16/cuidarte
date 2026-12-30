import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type AuthUser } from "@cuidarte/contracts";
import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";

import { type ActaEntregaCategoriaRecord } from "../domain/acta-entrega-categoria.types";
import { type ActaEntregaCategoriasRepository } from "../domain/acta-entrega-categorias.repository";
import { ActaEntregaCategoriasService } from "./acta-entrega-categorias.service";

const tenantId = "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054";
const otherTenantId = "8d22f0a1-2cc1-4b6a-b2a0-6403cb8f1165";

const admin: AuthUser = {
  id: "11111111-1111-4111-8111-111111111111",
  tenantId,
  email: "admin@centro-demo.test",
  fullName: "Admin",
  role: "admin",
  passwordSetByAdmin: true,
  permissions: ["actas_entrega.create"],
};

const superAdmin: AuthUser = { ...admin, role: "super_admin", tenantId: null };
const viewer: AuthUser = { ...admin, role: "director", permissions: ["actas_entrega.view"] };
const ajustesOnly: AuthUser = { ...admin, permissions: ["ajustes.actividades.manage"] };
const editor: AuthUser = { ...admin, permissions: ["actas_entrega.edit"] };

function createRecord(overrides: Partial<ActaEntregaCategoriaRecord> = {}) {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    tenantId,
    name: "Ropa",
    normalizedName: "ropa",
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deactivatedAt: null,
    ...overrides,
  } satisfies ActaEntregaCategoriaRecord;
}

function createFakeRepository(seed: ActaEntregaCategoriaRecord[] = []) {
  const records = [...seed];
  const repository: ActaEntregaCategoriasRepository = {
    findMany: async (query) =>
      records.filter(
        (record) =>
          (query.tenantId === null || record.tenantId === query.tenantId) &&
          (query.includeInactive || record.isActive),
      ),
    findById: async (id) => records.find((record) => record.id === id) ?? null,
    findByTenantAndNormalizedName: async (tenant, normalizedName) =>
      records.find(
        (record) => record.tenantId === tenant && record.normalizedName === normalizedName,
      ) ?? null,
    create: async (command) => {
      const record = createRecord({
        id: `00000000-0000-4000-8000-00000000000${records.length + 1}`,
        tenantId: command.tenantId,
        name: command.name,
        normalizedName: command.normalizedName,
      });
      records.push(record);
      return record;
    },
    update: async (command) => {
      const record = records.find((item) => item.id === command.id);
      assert.ok(record);
      record.name = command.name;
      record.normalizedName = command.normalizedName;
      return record;
    },
    updateStatus: async (command) => {
      const record = records.find((item) => item.id === command.id);
      assert.ok(record);
      record.isActive = command.isActive;
      record.deactivatedAt = command.isActive ? null : new Date("2026-02-01T00:00:00.000Z");
      return record;
    },
  };

  return { repository, records };
}

describe("ActaEntregaCategoriasService", () => {
  it("creates a category with a trimmed name and normalized name in the actor tenant", async () => {
    const { repository, records } = createFakeRepository();
    const service = new ActaEntregaCategoriasService(repository);

    const result = await service.create({ tenantId: null, name: "  Ropa Íntima " }, admin);

    assert.equal(result.name, "Ropa Íntima");
    assert.equal(result.tenantId, tenantId);
    assert.equal(result.isActive, true);
    assert.equal(records[0]?.normalizedName, "ropa intima");
  });

  it("rejects a duplicate normalized name in the same tenant", async () => {
    const { repository } = createFakeRepository([createRecord()]);
    const service = new ActaEntregaCategoriasService(repository);

    await assert.rejects(
      service.create({ tenantId: null, name: " RÓPA " }, admin),
      (error: unknown) =>
        error instanceof ConflictException &&
        error.message === "Ya existe una categoría con ese nombre.",
    );
  });

  it("allows the same name in another tenant", async () => {
    const { repository } = createFakeRepository([createRecord({ tenantId: otherTenantId })]);
    const service = new ActaEntregaCategoriasService(repository);

    const result = await service.create({ tenantId: null, name: "Ropa" }, admin);

    assert.equal(result.tenantId, tenantId);
  });

  it("requires a tenant for super_admin when creating", async () => {
    const { repository } = createFakeRepository();
    const service = new ActaEntregaCategoriasService(repository);

    await assert.rejects(
      service.create({ tenantId: null, name: "Ropa" }, superAdmin),
      BadRequestException,
    );
    const result = await service.create({ tenantId: otherTenantId, name: "Ropa" }, superAdmin);
    assert.equal(result.tenantId, otherTenantId);
  });

  it("forbids creating without the manage permission", async () => {
    const { repository } = createFakeRepository();
    const service = new ActaEntregaCategoriasService(repository);

    await assert.rejects(
      service.create({ tenantId: null, name: "Ropa" }, viewer),
      ForbiddenException,
    );
  });

  it("renames a category and rejects a duplicate of another category", async () => {
    const other = createRecord({
      id: "33333333-3333-4333-8333-333333333333",
      name: "Aseo",
      normalizedName: "aseo",
    });
    const { repository } = createFakeRepository([createRecord(), other]);
    const service = new ActaEntregaCategoriasService(repository);

    const renamed = await service.update(
      "22222222-2222-4222-8222-222222222222",
      { name: "Ropa nueva" },
      admin,
    );
    assert.equal(renamed.name, "Ropa nueva");

    await assert.rejects(
      service.update("22222222-2222-4222-8222-222222222222", { name: "aseo" }, admin),
      ConflictException,
    );
  });

  it("forbids managing categories of another tenant", async () => {
    const { repository } = createFakeRepository([createRecord({ tenantId: otherTenantId })]);
    const service = new ActaEntregaCategoriasService(repository);

    await assert.rejects(
      service.update("22222222-2222-4222-8222-222222222222", { name: "X" }, admin),
      ForbiddenException,
    );
  });

  it("deactivates setting deactivatedAt and reactivates clearing it", async () => {
    const { repository } = createFakeRepository([createRecord()]);
    const service = new ActaEntregaCategoriasService(repository);
    const id = "22222222-2222-4222-8222-222222222222";

    const deactivated = await service.updateStatus(id, { isActive: false }, admin);
    assert.equal(deactivated.isActive, false);
    assert.notEqual(deactivated.deactivatedAt, null);

    const activated = await service.updateStatus(id, { isActive: true }, admin);
    assert.equal(activated.isActive, true);
    assert.equal(activated.deactivatedAt, null);
  });

  it("lists only active categories by default and all with includeInactive", async () => {
    const { repository } = createFakeRepository([
      createRecord(),
      createRecord({
        id: "33333333-3333-4333-8333-333333333333",
        name: "Aseo",
        normalizedName: "aseo",
        isActive: false,
      }),
    ]);
    const service = new ActaEntregaCategoriasService(repository);

    const active = await service.list({ tenantId: null, includeInactive: false }, admin);
    const all = await service.list({ tenantId: null, includeInactive: true }, admin);

    assert.deepEqual(
      active.map((item) => item.name),
      ["Ropa"],
    );
    assert.equal(all.length, 2);
  });

  it("lets a view-only user list but not create, rename or change status", async () => {
    const { repository } = createFakeRepository([createRecord()]);
    const service = new ActaEntregaCategoriasService(repository);
    const id = "22222222-2222-4222-8222-222222222222";

    assert.equal(
      (await service.list({ tenantId: null, includeInactive: false }, viewer)).length,
      1,
    );
    await assert.rejects(service.create({ tenantId: null, name: "X" }, viewer), ForbiddenException);
    await assert.rejects(service.update(id, { name: "X" }, viewer), ForbiddenException);
    await assert.rejects(service.updateStatus(id, { isActive: false }, viewer), ForbiddenException);
  });

  it("denies a user with only ajustes.actividades.manage", async () => {
    const { repository } = createFakeRepository();
    const service = new ActaEntregaCategoriasService(repository);

    await assert.rejects(
      service.create({ tenantId: null, name: "X" }, ajustesOnly),
      ForbiddenException,
    );
    await assert.rejects(
      service.list({ tenantId: null, includeInactive: false }, ajustesOnly),
      ForbiddenException,
    );
  });

  it("allows actas_entrega.edit to create and falls back to roles without permissions", async () => {
    const { repository } = createFakeRepository();
    const service = new ActaEntregaCategoriasService(repository);
    const noPermissions = { ...admin, permissions: undefined } as unknown as AuthUser;
    const auditor = { ...noPermissions, role: "auditor" } as AuthUser;

    assert.equal((await service.create({ tenantId: null, name: "A" }, editor)).name, "A");
    assert.equal((await service.create({ tenantId: null, name: "B" }, noPermissions)).name, "B");
    const director = { ...noPermissions, role: "director" } as AuthUser;

    assert.equal(
      (await service.list({ tenantId: null, includeInactive: false }, director)).length,
      2,
    );
    await assert.rejects(
      service.list({ tenantId: null, includeInactive: false }, auditor),
      ForbiddenException,
    );
    await assert.rejects(
      service.create({ tenantId: null, name: "C" }, auditor),
      ForbiddenException,
    );
  });
});
