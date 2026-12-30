import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type AuthUser } from "@cuidarte/contracts";

import { ActaEntregaController } from "./acta-entrega.controller";

const currentUser: AuthUser = {
  id: "9f75c51f-74ab-40b7-84ef-9e4a93d14af1",
  tenantId: "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054",
  email: "admin@centro-demo.test",
  fullName: "Admin Centro Demo",
  role: "admin",
  passwordSetByAdmin: true,
};
const actaId = "1a3782f0-b999-412c-a0f4-31ed47cb8f3f";
const categoriaId = "0f1f1f1f-1111-4111-8111-111111111111";
const adultoId = "0b17e370-8f81-48c0-b707-c7046f497855";

const listItem = {
  id: actaId,
  tenantId: currentUser.tenantId!,
  tenantName: "Centro de Vida Demo",
  adultoMayorId: adultoId,
  documentNumber: "1020304050",
  fullName: "Rosa Elena Martinez Rojas",
  categoriaId,
  categoriaName: "Kit de aseo",
  deliveryDate: "2026-04-24",
  description: "Jabón y crema",
  createdAt: "2026-04-24T12:00:00.000Z",
  updatedAt: "2026-04-24T12:00:00.000Z",
  canDelete: true,
};

describe("ActaEntregaController", () => {
  it("passes list queries and current user to the service", async () => {
    let receivedQuery: unknown = null;
    let receivedActorId: string | null = null;
    const controller = new ActaEntregaController(
      {
        listActas: async (query: unknown, actor: AuthUser) => {
          receivedQuery = query;
          receivedActorId = actor.id;
          return [listItem];
        },
      } as never,
      {} as never,
    );

    const result = await controller.listActas({ search: "Rosa", deliveryMonth: "2026-04" }, {
      currentUser,
    } as never);

    assert.deepEqual(receivedQuery, { search: "Rosa", deliveryMonth: "2026-04", tenantId: null });
    assert.equal(receivedActorId, currentUser.id);
    assert.equal(result.actas[0]?.categoriaName, "Kit de aseo");
  });

  it("passes categoria options and adulto options queries", async () => {
    let categoriaQuery: unknown = null;
    let adultoQuery: unknown = null;
    const controller = new ActaEntregaController(
      {
        listCategoriaOptions: async (query: unknown) => {
          categoriaQuery = query;
          return [{ id: categoriaId, name: "Kit de aseo" }];
        },
        searchAdultosMayoresOptions: async (query: unknown) => {
          adultoQuery = query;
          return [
            {
              id: adultoId,
              tenantId: currentUser.tenantId!,
              tenantName: "Centro",
              documentNumber: "1",
              fullName: "Rosa",
            },
          ];
        },
      } as never,
      {} as never,
    );

    const categorias = await controller.listCategoriaOptions({}, { currentUser } as never);
    const adultos = await controller.searchAdultosMayoresOptions({ deliveryDate: "2026-04-24" }, {
      currentUser,
    } as never);

    assert.deepEqual(categoriaQuery, { tenantId: null });
    assert.deepEqual(categorias, { categorias: [{ id: categoriaId, name: "Kit de aseo" }] });
    assert.deepEqual(adultoQuery, {
      search: null,
      deliveryDate: "2026-04-24",
      limit: "suggestions",
      tenantId: null,
    });
    assert.equal(adultos.adultosMayores.length, 1);
  });

  it("passes create batch commands to the service", async () => {
    let receivedCommand: unknown = null;
    const controller = new ActaEntregaController(
      {
        createBatch: async (command: unknown) => {
          receivedCommand = command;
          return { createdCount: 1 };
        },
      } as never,
      {} as never,
    );

    const result = await controller.createBatch(
      {
        categoriaId,
        deliveryDate: "2026-04-24",
        description: "  Jabón y crema  ",
        adultoMayorIds: [adultoId],
      },
      { currentUser } as never,
    );

    assert.deepEqual(receivedCommand, {
      tenantId: null,
      categoriaId,
      deliveryDate: "2026-04-24",
      description: "Jabón y crema",
      adultoMayorIds: [adultoId],
    });
    assert.deepEqual(result, { createdCount: 1 });
  });

  it("rejects create commands without description", async () => {
    const controller = new ActaEntregaController({} as never, {} as never);

    await assert.rejects(
      controller.createBatch(
        { categoriaId, deliveryDate: "2026-04-24", description: " ", adultoMayorIds: [adultoId] },
        { currentUser } as never,
      ),
    );
  });

  it("passes update, get and delete requests to the service", async () => {
    const calls: string[] = [];
    const controller = new ActaEntregaController(
      {
        getActa: async (id: string) => {
          calls.push(`get:${id}`);
          return listItem;
        },
        updateActa: async (id: string, command: unknown) => {
          calls.push(`update:${id}:${JSON.stringify(command)}`);
          return listItem;
        },
        deleteActa: async (id: string) => {
          calls.push(`delete:${id}`);
        },
        deleteActas: async (ids: string[]) => {
          calls.push(`bulk:${ids.join(",")}`);
          return { deletedCount: ids.length };
        },
      } as never,
      {} as never,
    );
    const request = { currentUser } as never;

    await controller.getActa(actaId, request);
    await controller.updateActa(
      actaId,
      { categoriaId, deliveryDate: "2026-04-25", description: "Nuevo" },
      request,
    );
    const deleted = await controller.deleteActa(actaId, request);
    const bulk = await controller.deleteActas({ recordIds: [actaId] }, request);

    assert.deepEqual(calls, [
      `get:${actaId}`,
      `update:${actaId}:${JSON.stringify({ categoriaId, deliveryDate: "2026-04-25", description: "Nuevo" })}`,
      `delete:${actaId}`,
      `bulk:${actaId}`,
    ]);
    assert.deepEqual(deleted, { success: true });
    assert.deepEqual(bulk, { success: true, deletedCount: 1 });
  });

  it("streams the export zip with attachment headers and the parsed filters", async () => {
    let receivedQuery: unknown = null;
    const headers: Record<string, string> = {};
    let sent: unknown = null;
    const buffer = Buffer.from("zip");
    const controller = new ActaEntregaController(
      {} as never,
      {
        exportZip: async (query: unknown) => {
          receivedQuery = query;
          return { buffer, contentType: "application/zip", filename: "actas-entrega-2026-04.zip" };
        },
      } as never,
    );
    const reply = {
      header: (name: string, value: string) => {
        headers[name] = value;
        return reply;
      },
      send: (payload: unknown) => {
        sent = payload;
        return reply;
      },
    };

    await controller.exportActas(
      { deliveryMonth: "2026-04", search: "Rosa" },
      {
        currentUser,
      } as never,
      reply as never,
    );

    assert.deepEqual(receivedQuery, {
      search: "Rosa",
      deliveryMonth: "2026-04",
      tenantId: null,
      adultoMayorId: null,
    });
    assert.equal(headers["Content-Type"], "application/zip");
    assert.equal(
      headers["Content-Disposition"],
      "attachment; filename=\"actas-entrega-2026-04.zip\"; filename*=UTF-8''actas-entrega-2026-04.zip",
    );
    assert.equal(sent, buffer);
  });

  it("passes the person filter and encodes accented filenames", async () => {
    let receivedQuery: unknown = null;
    const headers: Record<string, string> = {};
    const adultoMayorId = "0b7a5d2e-6c1f-4a8b-9d3e-000000000001";
    const controller = new ActaEntregaController(
      {} as never,
      {
        exportZip: async (query: unknown) => {
          receivedQuery = query;
          return {
            buffer: Buffer.from("pdf"),
            contentType: "application/pdf",
            filename: "85160105 ABDALA SAAD Dotación.pdf",
          };
        },
      } as never,
    );
    const reply = {
      header: (name: string, value: string) => {
        headers[name] = value;
        return reply;
      },
      send: () => reply,
    };

    await controller.exportActas({ adultoMayorId }, { currentUser } as never, reply as never);

    assert.deepEqual(receivedQuery, {
      search: null,
      deliveryMonth: null,
      tenantId: null,
      adultoMayorId,
    });
    assert.equal(headers["Content-Type"], "application/pdf");
    assert.equal(
      headers["Content-Disposition"],
      "attachment; filename=\"85160105 ABDALA SAAD Dotacion.pdf\"; filename*=UTF-8''85160105%20ABDALA%20SAAD%20Dotaci%C3%B3n.pdf",
    );
  });
});
