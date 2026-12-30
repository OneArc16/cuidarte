import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type AuthUser } from "@cuidarte/contracts";

import { ActaEntregaPdfDocumentsService } from "../../acta-entrega/application/acta-entrega-pdf-documents.service";
import { ActaEntregaService } from "../../acta-entrega/application/acta-entrega.service";
import { type ActaEntregaRepository } from "../../acta-entrega/domain/acta-entrega.repository";
import { type ActaEntregaRecord } from "../../acta-entrega/domain/acta-entrega.types";
import { ActaEntregaReportSource } from "./acta-entrega-report.source";

const tenantId = "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054";
const actor: AuthUser = {
  id: "9f75c51f-74ab-40b7-84ef-9e4a93d14af1",
  tenantId,
  email: "admin@centro-demo.test",
  fullName: "Admin",
  role: "admin",
  passwordSetByAdmin: true,
};
const scope = { tenantId, tenantName: "Centro Demo" };

function record(index: number, categoriaName: string): ActaEntregaRecord {
  return {
    id: `acta-${index}`,
    tenantId,
    tenantName: "Centro Demo",
    adultoMayorId: `adulto-${index}`,
    documentNumber: String(100 + index),
    fullName: `Persona ${index}`,
    categoriaId: categoriaName,
    categoriaName,
    deliveryDate: "2026-12-30",
    description: "Camisas",
    createdAt: new Date("2026-12-30T12:00:00.000Z"),
    updatedAt: new Date("2026-12-30T12:00:00.000Z"),
  };
}

function setup(records: ActaEntregaRecord[]) {
  const findManyCalls: unknown[] = [];
  const renderedChunks: number[] = [];
  const repository = {
    findMany: async (query: unknown) => {
      findManyCalls.push(query);
      return records;
    },
    findTenantPdfProfiles: async () => [
      { id: tenantId, name: "Centro Demo", city: "Guamal", department: "Magdalena" },
    ],
  } as unknown as ActaEntregaRepository;
  const pdfDocuments = new ActaEntregaPdfDocumentsService(
    repository,
    {
      renderMany: async (documents) => {
        renderedChunks.push(documents.length);
        return documents.map(() => Buffer.from("pdf"));
      },
    },
    {
      getInstitutionalLogoDataUrl: async () => null,
      getMembreteDataUrl: async () => "data:image/png;base64,AAA",
      getTenantLogoDataUrl: async () => null,
      getDirectorSignatureDataUrl: async () => null,
    },
  );
  const source = new ActaEntregaReportSource(new ActaEntregaService(repository), pdfDocuments);

  return { source, findManyCalls, renderedChunks };
}

describe("ActaEntregaReportSource", () => {
  it("counts the actas of the tenant with the month and search filters", async () => {
    const { source, findManyCalls } = setup([record(1, "Dotación"), record(2, "Dotación")]);

    const availability = await source.count(scope, "2026-12", {
      search: "Persona",
      activityTypeId: null,
      organizer: null,
      categoriaId: null,
    });

    assert.equal(availability.type, "ACTAS_ENTREGA");
    assert.equal(availability.availableDocuments, 2);
    assert.deepEqual(findManyCalls, [
      {
        search: "Persona",
        deliveryMonth: "2026-12",
        tenantId,
        scope: { type: "tenant", tenantId },
      },
    ]);
  });

  it("treats ALL as no month filter and a missing search as null", async () => {
    const { source, findManyCalls } = setup([]);

    await source.count(scope, "ALL");

    assert.deepEqual(findManyCalls, [
      { search: null, deliveryMonth: null, tenantId, scope: { type: "tenant", tenantId } },
    ]);
  });

  it("yields folder paths in layout order, rendering in chunks", async () => {
    const records = Array.from({ length: 10 }, (_, index) =>
      record(index + 1, index % 2 === 0 ? "Dotación" : "Salida de campo"),
    );
    const { source, renderedChunks } = setup(records);
    const documents = [];

    for await (const document of source.documents(scope, "ALL", actor)) {
      documents.push(document);
    }

    assert.equal(documents.length, 10);
    assert.equal(documents[0]?.filename, "Dotación/101 PERSONA 1 Dotación 30-12-2026.pdf");
    assert.equal(documents[1]?.filename, "Salida de campo/102 PERSONA 2 Salida de campo 30-12-2026.pdf");
    assert.equal(documents[0]?.contentType, "application/pdf");
    assert.equal(new Set(documents.map((document) => document.filename)).size, 10);
    assert.deepEqual(renderedChunks, [8, 2]);
  });

  it("restricts count and documents to the selected categoria", async () => {
    const records = [record(1, "Dotación"), record(2, "Salida de campo"), record(3, "Dotación")];
    const { source } = setup(records);
    const filters = {
      search: null,
      activityTypeId: null,
      organizer: null,
      categoriaId: "Dotación",
    };

    const availability = await source.count(scope, "ALL", filters);
    const filenames: string[] = [];
    for await (const document of source.documents(scope, "ALL", actor, filters)) {
      filenames.push(document.filename);
    }

    assert.equal(availability.availableDocuments, 2);
    assert.equal(filenames.length, 2);
    assert.ok(filenames.every((name) => name.startsWith("Dotación/")));
  });

  it("returns every categoria when categoriaId is null and nothing for a foreign one", async () => {
    const { source } = setup([record(1, "Dotación"), record(2, "Salida de campo")]);
    const base = { search: null, activityTypeId: null, organizer: null };

    assert.equal(
      (await source.count(scope, "ALL", { ...base, categoriaId: null })).availableDocuments,
      2,
    );
    assert.equal(
      (await source.count(scope, "ALL", { ...base, categoriaId: "otra" })).availableDocuments,
      0,
    );
  });
});
