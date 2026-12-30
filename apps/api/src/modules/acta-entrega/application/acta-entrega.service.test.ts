import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type AuthUser } from "@cuidarte/contracts";
import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";

import { type ActaEntregaRepository } from "../domain/acta-entrega.repository";
import {
  type ActaEntregaAdultoOptionRecord,
  type ActaEntregaCategoriaRecord,
  type ActaEntregaRecord,
} from "../domain/acta-entrega.types";
import { ActaEntregaService } from "./acta-entrega.service";

const tenantId = "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054";
const otherTenantId = "a3a9a0c8-3a8c-4a63-b7a2-9a2a1a8d7a11";
const categoriaId = "0f1f1f1f-1111-4111-8111-111111111111";
const inactiveCategoriaId = "0f1f1f1f-2222-4222-8222-222222222222";
const adultoAId = "0b17e370-8f81-48c0-b707-c7046f497855";
const adultoBId = "1b17e370-8f81-48c0-b707-c7046f497855";
const actaId = "1a3782f0-b999-412c-a0f4-31ed47cb8f3f";

const adminUser: AuthUser = {
  id: "9f75c51f-74ab-40b7-84ef-9e4a93d14af1",
  tenantId,
  email: "admin@centro-demo.test",
  fullName: "Admin",
  role: "admin",
  passwordSetByAdmin: true,
};
const auditorUser: AuthUser = { ...adminUser, role: "auditor" };
const directorUser: AuthUser = { ...adminUser, role: "director" };
const viewerUser: AuthUser = { ...adminUser, role: "medico", permissions: ["actas_entrega.view"] };
const medicoUser: AuthUser = { ...adminUser, role: "medico" };
const superAdminUser: AuthUser = { ...adminUser, tenantId: null, role: "super_admin" };

function adulto(id: string, overrides: Partial<ActaEntregaAdultoOptionRecord> = {}) {
  return {
    id,
    tenantId,
    tenantName: "Centro Demo",
    documentNumber: `doc-${id.slice(0, 4)}`,
    fullName: `Adulto ${id.slice(0, 4)}`,
    status: "alive" as const,
    deathDate: null,
    programPeriods: [{ activationDate: "2026-01-01", inactivationDate: null }],
    ...overrides,
  } satisfies ActaEntregaAdultoOptionRecord;
}

function record(overrides: Partial<ActaEntregaRecord> = {}): ActaEntregaRecord {
  return {
    id: actaId,
    tenantId,
    tenantName: "Centro Demo",
    adultoMayorId: adultoAId,
    documentNumber: "100",
    fullName: "Rosa Martinez",
    categoriaId,
    categoriaName: "Kit de aseo",
    deliveryDate: "2026-04-24",
    description: "Jabón y crema",
    createdAt: new Date("2026-04-24T12:00:00.000Z"),
    updatedAt: new Date("2026-04-24T12:00:00.000Z"),
    ...overrides,
  };
}

function categoria(
  id: string,
  isActive: boolean,
  overrides: Partial<ActaEntregaCategoriaRecord> = {},
): ActaEntregaCategoriaRecord {
  return { id, tenantId, name: isActive ? "Kit de aseo" : "Antigua", isActive, ...overrides };
}

type Calls = {
  createMany: unknown[];
  update: unknown[];
  delete: unknown[];
  deleteMany: unknown[];
  findMany: unknown[];
};

function createService(overrides: Partial<ActaEntregaRepository> = {}) {
  const calls: Calls = { createMany: [], update: [], delete: [], deleteMany: [], findMany: [] };
  const repository: ActaEntregaRepository = {
    findMany: async (query) => {
      calls.findMany.push(query);
      return [record()];
    },
    findById: async () => record(),
    findTenantPdfProfiles: async () => [],
    createExportAudit: async () => undefined,
    findTenantOptions: async () => [{ id: tenantId, name: "Centro Demo" }],
    findActiveCategorias: async () => [{ ...categoria(categoriaId, true) }],
    findCategoriaById: async (_tenantId, id) =>
      id === categoriaId
        ? categoria(categoriaId, true)
        : id === inactiveCategoriaId
          ? categoria(inactiveCategoriaId, false)
          : null,
    searchAdultosMayoresOptions: async () => [adulto(adultoAId)],
    findAdultosMayoresByIds: async (_tenant, ids) => ids.map((id) => adulto(id)),
    findAdultoMayorById: async () => adulto(adultoAId),
    createMany: async (command) => {
      calls.createMany.push(command);
      return command.adultoMayorIds.length;
    },
    update: async (command) => {
      calls.update.push(command);
      return record({
        categoriaId: command.categoriaId,
        deliveryDate: command.deliveryDate,
        description: command.description,
      });
    },
    delete: async (command) => {
      calls.delete.push(command);
      return record();
    },
    deleteMany: async (command) => {
      calls.deleteMany.push(command);
      return command.ids.map((id) => record({ id }));
    },
    ...overrides,
  };

  return { service: new ActaEntregaService(repository), calls };
}

const createCommand = {
  tenantId: null,
  categoriaId,
  deliveryDate: "2026-04-24",
  description: "Jabón y crema",
  adultoMayorIds: [adultoAId, adultoBId],
};

describe("ActaEntregaService", () => {
  it("lists actas scoped to the actor tenant and exposes canDelete", async () => {
    const { service, calls } = createService();

    const actas = await service.listActas(
      { search: "Rosa", deliveryMonth: "2026-04", tenantId: null },
      viewerUser,
    );

    assert.deepEqual(calls.findMany[0], {
      search: "Rosa",
      deliveryMonth: "2026-04",
      tenantId: tenantId,
      scope: { type: "tenant", tenantId },
    });
    assert.equal(actas[0]?.categoriaName, "Kit de aseo");
    assert.equal(actas[0]?.description, "Jabón y crema");
    assert.equal(actas[0]?.canDelete, false);
    assert.equal(
      (await service.listActas({ search: null, deliveryMonth: null, tenantId: null }, adminUser))[0]
        ?.canDelete,
      true,
    );
  });

  it("rejects listing for another tenant and for users without access", async () => {
    const { service } = createService();

    await assert.rejects(
      service.listActas({ search: null, deliveryMonth: null, tenantId: otherTenantId }, adminUser),
      ForbiddenException,
    );
    await assert.rejects(
      service.listActas({ search: null, deliveryMonth: null, tenantId: null }, medicoUser),
      ForbiddenException,
    );
  });

  it("returns tenant options only for super admin", async () => {
    const { service } = createService();

    assert.deepEqual(await service.listTenantOptions(adminUser), []);
    assert.deepEqual(await service.listTenantOptions(superAdminUser), [
      { id: tenantId, name: "Centro Demo" },
    ]);
  });

  it("creates one acta row per selected adulto mayor with shared fields", async () => {
    const { service, calls } = createService();

    const result = await service.createBatch(createCommand, adminUser);

    assert.deepEqual(result, { createdCount: 2 });
    assert.deepEqual(calls.createMany, [
      {
        tenantId,
        actorUserId: adminUser.id,
        categoriaId,
        deliveryDate: "2026-04-24",
        description: "Jabón y crema",
        adultoMayorIds: [adultoAId, adultoBId],
      },
    ]);
  });

  it("requires the tenant for super admin and rejects foreign tenants for others", async () => {
    const { service } = createService();

    await assert.rejects(service.createBatch(createCommand, superAdminUser), BadRequestException);
    await assert.rejects(
      service.createBatch({ ...createCommand, tenantId: otherTenantId }, adminUser),
      ForbiddenException,
    );
  });

  it("rejects an inactive or unknown categoria", async () => {
    const { service, calls } = createService();

    for (const id of [inactiveCategoriaId, "0f1f1f1f-3333-4333-8333-333333333333"]) {
      await assert.rejects(
        service.createBatch({ ...createCommand, categoriaId: id }, adminUser),
        (error: unknown) =>
          error instanceof BadRequestException &&
          error.message === "La categoría seleccionada no está disponible.",
      );
    }
    assert.equal(calls.createMany.length, 0);
  });

  it("rejects adultos that do not belong to the tenant", async () => {
    const { service, calls } = createService({
      findAdultosMayoresByIds: async () => [adulto(adultoAId)],
    });

    await assert.rejects(service.createBatch(createCommand, adminUser), BadRequestException);
    assert.equal(calls.createMany.length, 0);
  });

  it("rejects adultos not active in the program on the delivery date", async () => {
    const { service, calls } = createService({
      findAdultosMayoresByIds: async (_tenant, ids) =>
        ids.map((id) =>
          adulto(id, {
            programPeriods: [{ activationDate: "2026-06-01", inactivationDate: null }],
          }),
        ),
    });

    await assert.rejects(service.createBatch(createCommand, adminUser), BadRequestException);
    assert.equal(calls.createMany.length, 0);
  });

  it("rejects adultos deceased before the delivery date", async () => {
    const { service } = createService({
      findAdultosMayoresByIds: async (_tenant, ids) =>
        ids.map((id) => adulto(id, { status: "deceased", deathDate: "2026-04-01" })),
    });

    await assert.rejects(service.createBatch(createCommand, adminUser), BadRequestException);
  });

  it("does not let auditors or unauthorized roles create, update or delete", async () => {
    const { service, calls } = createService();
    const update = { categoriaId, deliveryDate: "2026-04-24", description: "x" };

    for (const actor of [auditorUser, medicoUser]) {
      await assert.rejects(service.createBatch(createCommand, actor), ForbiddenException);
      await assert.rejects(service.updateActa(actaId, update, actor), ForbiddenException);
      await assert.rejects(service.deleteActa(actaId, actor), ForbiddenException);
      await assert.rejects(service.deleteActas([actaId], actor), ForbiddenException);
    }
    assert.equal(calls.createMany.length + calls.update.length, 0);
    assert.equal(calls.delete.length + calls.deleteMany.length, 0);
  });

  it("enforces actas_entrega.delete independently of edit permissions", async () => {
    const { service, calls } = createService();
    const editorOnly: AuthUser = {
      ...medicoUser,
      permissions: ["actas_entrega.view", "actas_entrega.create", "actas_entrega.edit"],
    };
    const deleterOnly: AuthUser = {
      ...medicoUser,
      permissions: ["actas_entrega.view", "actas_entrega.delete"],
    };

    await assert.rejects(service.deleteActa(actaId, editorOnly), ForbiddenException);
    await service.deleteActa(actaId, deleterOnly);
    assert.deepEqual(calls.delete, [
      { id: actaId, actorUserId: deleterOnly.id, scope: { type: "tenant", tenantId } },
    ]);
    assert.deepEqual(await service.deleteActas([actaId], deleterOnly), { deletedCount: 1 });
  });

  it("throws not found when deleting a missing acta or any missing bulk id", async () => {
    const { service } = createService({
      delete: async () => null,
      deleteMany: async () => null,
    });

    await assert.rejects(service.deleteActa(actaId, adminUser), NotFoundException);
    await assert.rejects(service.deleteActas([actaId], adminUser), NotFoundException);
  });

  it("gets an acta in scope or throws not found", async () => {
    const { service } = createService();
    const detail = await service.getActa(actaId, directorUser);

    assert.equal(detail.id, actaId);
    assert.equal(detail.createdAt, "2026-04-24T12:00:00.000Z");

    const { service: missing } = createService({ findById: async () => null });
    await assert.rejects(missing.getActa(actaId, adminUser), NotFoundException);
  });

  it("updates categoria, date and description", async () => {
    const { service, calls } = createService();

    const detail = await service.updateActa(
      actaId,
      { categoriaId, deliveryDate: "2026-04-25", description: "Nuevo" },
      adminUser,
    );

    assert.deepEqual(calls.update, [
      {
        id: actaId,
        actorUserId: adminUser.id,
        categoriaId,
        deliveryDate: "2026-04-25",
        description: "Nuevo",
      },
    ]);
    assert.equal(detail.description, "Nuevo");
  });

  it("rejects switching to an inactive categoria but keeps the current one", async () => {
    const { service, calls } = createService();

    await assert.rejects(
      service.updateActa(
        actaId,
        { categoriaId: inactiveCategoriaId, deliveryDate: "2026-04-24", description: "x" },
        adminUser,
      ),
      (error: unknown) =>
        error instanceof BadRequestException &&
        error.message === "La categoría seleccionada no está disponible.",
    );
    assert.equal(calls.update.length, 0);

    const { service: inactiveSelf, calls: selfCalls } = createService({
      findById: async () => record({ categoriaId: inactiveCategoriaId }),
    });
    await inactiveSelf.updateActa(
      actaId,
      { categoriaId: inactiveCategoriaId, deliveryDate: "2026-04-24", description: "x" },
      adminUser,
    );
    assert.equal(selfCalls.update.length, 1);
  });

  it("returns not found when updating a missing acta", async () => {
    const { service } = createService({ findById: async () => null });

    await assert.rejects(
      service.updateActa(
        actaId,
        { categoriaId, deliveryDate: "2026-04-24", description: "x" },
        adminUser,
      ),
      NotFoundException,
    );
  });

  it("lists active categorias for viewers and managers, resolving super admin tenant", async () => {
    const received: string[] = [];
    const { service } = createService({
      findActiveCategorias: async (id) => {
        received.push(id);
        return [categoria(categoriaId, true)];
      },
    });

    assert.deepEqual(await service.listCategoriaOptions({ tenantId: null }, directorUser), [
      { id: categoriaId, name: "Kit de aseo" },
    ]);
    await service.listCategoriaOptions({ tenantId: otherTenantId }, superAdminUser);
    assert.deepEqual(received, [tenantId, otherTenantId]);
    await assert.rejects(
      service.listCategoriaOptions({ tenantId: null }, superAdminUser),
      BadRequestException,
    );
    await assert.rejects(
      service.listCategoriaOptions({ tenantId: otherTenantId }, adminUser),
      ForbiddenException,
    );
    await assert.rejects(
      service.listCategoriaOptions({ tenantId: null }, auditorUser),
      ForbiddenException,
    );
    await assert.rejects(
      service.listCategoriaOptions({ tenantId: null }, medicoUser),
      ForbiddenException,
    );
  });

  it("searches adulto options for managers with the delivery date", async () => {
    let received: unknown = null;
    const { service } = createService({
      searchAdultosMayoresOptions: async (query) => {
        received = query;
        return [adulto(adultoAId)];
      },
    });

    const options = await service.searchAdultosMayoresOptions(
      { tenantId: null, deliveryDate: "2026-04-24", search: "ro", limit: "all" },
      adminUser,
    );

    assert.deepEqual(received, {
      tenantId,
      deliveryDate: "2026-04-24",
      search: "ro",
      limit: "all",
    });
    assert.equal(options[0]?.id, adultoAId);
    await assert.rejects(
      service.searchAdultosMayoresOptions(
        { tenantId: null, deliveryDate: "2026-04-24", search: null, limit: "all" },
        auditorUser,
      ),
      ForbiddenException,
    );
  });
});
