import { describe, expect, it } from "vitest";

import {
  canExportActaEntrega,
  canManageActaEntrega,
  canOpenActaEntrega,
} from "./acta-entrega-permissions";

describe("acta de entrega permissions", () => {
  it("falls back to roles without loaded permissions", () => {
    expect(canOpenActaEntrega({ role: "auditor" })).toBe(false);
    expect(canOpenActaEntrega({ role: "director" })).toBe(true);
    expect(canManageActaEntrega({ role: "auditor" })).toBe(false);
    expect(canManageActaEntrega({ role: "director" })).toBe(true);
    expect(canOpenActaEntrega({ role: "medico" })).toBe(false);
  });

  it("uses actas_entrega permissions when loaded", () => {
    expect(canOpenActaEntrega({ role: "medico", permissions: ["actas_entrega.view"] })).toBe(true);
    expect(canManageActaEntrega({ role: "medico", permissions: ["actas_entrega.view"] })).toBe(
      false,
    );
    expect(canManageActaEntrega({ role: "medico", permissions: ["actas_entrega.create"] })).toBe(
      true,
    );
    expect(canOpenActaEntrega({ role: "admin", permissions: ["alimentacion.view"] })).toBe(false);
  });

  it("gates export by actas_entrega.export or editor role fallback", () => {
    expect(canExportActaEntrega({ role: "director" })).toBe(true);
    expect(canExportActaEntrega({ role: "auditor" })).toBe(false);
    expect(canExportActaEntrega({ role: "medico", permissions: ["actas_entrega.export"] })).toBe(
      true,
    );
    expect(canExportActaEntrega({ role: "admin", permissions: ["actas_entrega.view"] })).toBe(
      false,
    );
  });
});
