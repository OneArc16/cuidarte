import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ACTA_ENTREGA_EXPORT_EMPTY_MESSAGE,
  ACTA_ENTREGA_EXPORT_MAX_RECORDS,
  ACTA_ENTREGA_EXPORT_TOO_MANY_MESSAGE,
  type AuthUser,
} from "@cuidarte/contracts";
import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import JSZip from "jszip";

import {
  type ActaEntregaPdfAssets,
  type ActaEntregaPdfRenderer,
} from "../domain/acta-entrega-pdf.ports";
import { type ActaEntregaRepository } from "../domain/acta-entrega.repository";
import { type ActaEntregaRecord } from "../domain/acta-entrega.types";
import { ActaEntregaPdfDocumentsService } from "./acta-entrega-pdf-documents.service";
import { ActaEntregaExportService } from "./acta-entrega-export.service";
import { ActaEntregaService } from "./acta-entrega.service";

const tenantId = "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054";
const adminUser: AuthUser = {
  id: "9f75c51f-74ab-40b7-84ef-9e4a93d14af1",
  tenantId,
  email: "admin@centro-demo.test",
  fullName: "Admin",
  role: "admin",
  passwordSetByAdmin: true,
};

function record(index: number, overrides: Partial<ActaEntregaRecord> = {}): ActaEntregaRecord {
  return {
    id: `acta-${index}`,
    tenantId,
    tenantName: "Centro Demo",
    adultoMayorId: `adulto-${index}`,
    documentNumber: String(100 + index),
    fullName: `Persona ${index}`,
    categoriaId: "cat-1",
    categoriaName: "Dotación",
    deliveryDate: "2026-12-30",
    description: "Camisas",
    createdAt: new Date("2026-12-30T12:00:00.000Z"),
    updatedAt: new Date("2026-12-30T12:00:00.000Z"),
    ...overrides,
  };
}

function setup(records: ActaEntregaRecord[]) {
  const calls = {
    findMany: [] as unknown[],
    audit: [] as unknown[],
    rendered: [] as string[][],
    signatures: [] as string[],
  };
  const repository = {
    findMany: async (query: unknown) => {
      calls.findMany.push(query);
      return records;
    },
    findTenantPdfProfiles: async () => [
      { id: tenantId, name: "Centro Demo", city: "Guamal", department: "Magdalena" },
    ],
    createExportAudit: async (command: unknown) => {
      calls.audit.push(command);
    },
  } as unknown as ActaEntregaRepository;
  const renderer: ActaEntregaPdfRenderer = {
    renderMany: async (documents) => {
      calls.rendered.push([...documents]);
      return documents.map((_, index) => Buffer.from(`pdf-${index}`));
    },
  };
  const assets: ActaEntregaPdfAssets = {
    getInstitutionalLogoDataUrl: async () => null,
    getMembreteDataUrl: async () => "data:image/png;base64,AAA",
    getTenantLogoDataUrl: async () => null,
    getDirectorSignatureDataUrl: async (requestedTenantId: string) => {
      calls.signatures.push(requestedTenantId);
      return "data:image/png;base64,DIRECTOR";
    },
  };
  const service = new ActaEntregaExportService(
    new ActaEntregaService(repository),
    repository,
    new ActaEntregaPdfDocumentsService(repository, renderer, assets),
  );

  return { service, calls };
}

describe("ActaEntregaExportService", () => {
  it("denies users without the export permission, including auditors", async () => {
    const { service, calls } = setup([record(1)]);

    await assert.rejects(
      service.exportZip(
        { search: null, deliveryMonth: null, tenantId: null },
        {
          ...adminUser,
          role: "auditor",
        },
      ),
      ForbiddenException,
    );
    await assert.rejects(
      service.exportZip(
        { search: null, deliveryMonth: null, tenantId: null },
        {
          ...adminUser,
          permissions: ["actas_entrega.view"],
        },
      ),
      ForbiddenException,
    );
    assert.equal(calls.findMany.length, 0);
  });

  it("uses the scoped list query with the requested filters", async () => {
    const { service, calls } = setup([record(1)]);

    await service.exportZip(
      { search: "Persona", deliveryMonth: "2026-12", tenantId: null },
      adminUser,
    );

    assert.deepEqual(calls.findMany, [
      {
        search: "Persona",
        deliveryMonth: "2026-12",
        tenantId,
        scope: { type: "tenant", tenantId },
      },
    ]);
  });

  it("rejects a different tenant for tenant-scoped users", async () => {
    const { service } = setup([record(1)]);

    await assert.rejects(
      service.exportZip(
        {
          search: null,
          deliveryMonth: null,
          tenantId: "a3a9a0c8-3a8c-4a63-b7a2-9a2a1a8d7a11",
        },
        adminUser,
      ),
      ForbiddenException,
    );
  });

  it("fails when there are no actas", async () => {
    const { service } = setup([]);

    await assert.rejects(
      service.exportZip({ search: null, deliveryMonth: null, tenantId: null }, adminUser),
      (error: unknown) =>
        error instanceof NotFoundException && error.message === ACTA_ENTREGA_EXPORT_EMPTY_MESSAGE,
    );
  });

  it("fails above the maximum number of actas without rendering", async () => {
    const { service, calls } = setup(
      Array.from({ length: ACTA_ENTREGA_EXPORT_MAX_RECORDS + 1 }, (_, index) => record(index)),
    );

    await assert.rejects(
      service.exportZip({ search: null, deliveryMonth: null, tenantId: null }, adminUser),
      (error: unknown) =>
        error instanceof BadRequestException &&
        error.message === ACTA_ENTREGA_EXPORT_TOO_MANY_MESSAGE,
    );
    assert.equal(calls.rendered.length, 0);
  });

  it("builds a zip with one folder per categoria, audits the export and names the file", async () => {
    const { service, calls } = setup([record(1), record(2, { categoriaName: "Salida de campo" })]);

    const file = await service.exportZip(
      { search: null, deliveryMonth: "2026-12", tenantId: null },
      adminUser,
    );
    const zip = await JSZip.loadAsync(file.buffer);

    assert.equal(file.filename, "actas-entrega-2026-12.zip");
    assert.equal(file.contentType, "application/zip");
    assert.deepEqual(
      Object.keys(zip.files)
        .filter((name) => !name.endsWith("/"))
        .sort(),
      ["Dotación/101 PERSONA 1 Dotación 30-12-2026.pdf", "Salida de campo/102 PERSONA 2 Salida de campo 30-12-2026.pdf"],
    );
    assert.equal(calls.rendered.length, 1);
    assert.match(calls.rendered[0]?.[0] ?? "", /GUAMAL - MAGDALENA/);
    assert.deepEqual(calls.audit, [
      {
        actorUserId: adminUser.id,
        targetTenantId: tenantId,
        deliveryMonth: "2026-12",
        search: null,
        exportedCount: 2,
        tenantIds: [tenantId],
      },
    ]);
  });
});

describe("ActaEntregaExportService per person", () => {
  const query = { search: null, deliveryMonth: "2026-12", tenantId: null };

  it("returns the single PDF directly when the person has one acta", async () => {
    const { service, calls } = setup([
      record(1, { adultoMayorId: "adulto-x", documentNumber: "85160105", fullName: "Abdala Saad" }),
      record(2),
    ]);

    const file = await service.exportZip({ ...query, adultoMayorId: "adulto-x" }, adminUser);

    assert.equal(file.contentType, "application/pdf");
    assert.equal(file.filename, "85160105 ABDALA SAAD Dotación 30-12-2026.pdf");
    assert.equal(file.buffer.toString(), "pdf-0");
    assert.equal(calls.rendered[0]?.length, 1);
  });

  it("returns a ZIP with one folder per categoria for that person only", async () => {
    const { service } = setup([
      record(1, { adultoMayorId: "adulto-x", documentNumber: "85160105", fullName: "Abdala Saad" }),
      record(2, {
        id: "acta-2b",
        adultoMayorId: "adulto-x",
        documentNumber: "85160105",
        fullName: "Abdala Saad",
        categoriaName: "Salida de campo",
      }),
      record(3),
    ]);

    const file = await service.exportZip({ ...query, adultoMayorId: "adulto-x" }, adminUser);
    const zip = await JSZip.loadAsync(file.buffer);
    const paths = Object.values(zip.files)
      .filter((entry) => !entry.dir)
      .map((entry) => entry.name)
      .sort();

    assert.equal(file.contentType, "application/zip");
    assert.equal(file.filename, "85160105 ABDALA SAAD.zip");
    assert.deepEqual(paths, [
      "Dotación/85160105 ABDALA SAAD Dotación 30-12-2026.pdf",
      "Salida de campo/85160105 ABDALA SAAD Salida de campo 30-12-2026.pdf",
    ]);
  });

  it("fails with the empty message when the person has no accessible actas", async () => {
    const { service } = setup([record(1)]);

    await assert.rejects(
      service.exportZip({ ...query, adultoMayorId: "adulto-missing" }, adminUser),
      (error: unknown) =>
        error instanceof NotFoundException && error.message === ACTA_ENTREGA_EXPORT_EMPTY_MESSAGE,
    );
  });
});

describe("ActaEntregaExportService director signature", () => {
  it("loads the director signature once per tenant and embeds it in every acta", async () => {
    const { service, calls } = setup([record(1), record(2)]);

    await service.exportZip({ search: null, deliveryMonth: null, tenantId: null }, adminUser);

    assert.deepEqual(calls.signatures, [tenantId]);
    assert.equal(calls.rendered[0]?.length, 2);
    for (const html of calls.rendered[0] ?? []) {
      assert.match(html, /data:image\/png;base64,DIRECTOR/);
    }
  });
});
