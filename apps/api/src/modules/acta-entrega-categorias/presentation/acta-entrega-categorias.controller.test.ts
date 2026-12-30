import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type AuthUser } from "@cuidarte/contracts";

import { type ActaEntregaCategoriasService } from "../application/acta-entrega-categorias.service";
import { ActaEntregaCategoriasController } from "./acta-entrega-categorias.controller";

const categoria = {
  id: "22222222-2222-4222-8222-222222222222",
  tenantId: "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054",
  name: "Ropa",
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deactivatedAt: null,
};
const currentUser = { id: "u", role: "admin" } as unknown as AuthUser;
const request = { currentUser } as never;

describe("ActaEntregaCategoriasController", () => {
  it("wraps service results in the contract response envelopes and parses inputs", async () => {
    const calls: unknown[] = [];
    const service = {
      list: async (query: unknown) => {
        calls.push(query);
        return [categoria];
      },
      create: async (command: unknown) => {
        calls.push(command);
        return categoria;
      },
      update: async (id: string, command: unknown) => {
        calls.push([id, command]);
        return categoria;
      },
      updateStatus: async (id: string, command: unknown) => {
        calls.push([id, command]);
        return { ...categoria, isActive: false };
      },
    } as unknown as ActaEntregaCategoriasService;
    const controller = new ActaEntregaCategoriasController(service);

    assert.deepEqual(await controller.list({ includeInactive: "true" }, request), {
      categorias: [categoria],
    });
    assert.deepEqual(await controller.create({ name: "  Ropa " }, request), { categoria });
    assert.deepEqual(await controller.update(categoria.id, { name: "Ropa" }, request), {
      categoria,
    });
    const status = await controller.updateStatus(categoria.id, { isActive: false }, request);

    assert.equal(status.categoria.isActive, false);
    assert.deepEqual(calls[0], { tenantId: null, includeInactive: true });
    assert.deepEqual(calls[1], { tenantId: null, name: "Ropa" });
    assert.deepEqual(calls[3], [categoria.id, { isActive: false }]);
  });

  it("rejects an invalid id param", async () => {
    const controller = new ActaEntregaCategoriasController({} as ActaEntregaCategoriasService);

    await assert.rejects(controller.update("not-a-uuid", { name: "Ropa" }, request));
  });
});
