import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { InternalServerErrorException } from "@nestjs/common";

import {
  type ActaEntregaPdfAssets,
  type ActaEntregaPdfRenderer,
} from "../domain/acta-entrega-pdf.ports";
import { type ActaEntregaRepository } from "../domain/acta-entrega.repository";
import { type ActaEntregaRecord } from "../domain/acta-entrega.types";
import { ActaEntregaPdfDocumentsService } from "./acta-entrega-pdf-documents.service";

const tenantId = "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054";

function record(index: number): ActaEntregaRecord {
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
  };
}

function build(renderMany: ActaEntregaRenderMany) {
  const repository = {
    findTenantPdfProfiles: async () => [
      { id: tenantId, name: "Centro Demo", city: "Guamal", department: "Magdalena" },
    ],
  } as unknown as ActaEntregaRepository;
  const assets = {
    getInstitutionalLogoDataUrl: async () => null,
    getMembreteDataUrl: async () => null,
    getTenantLogoDataUrl: async () => null,
    getDirectorSignatureDataUrl: async () => null,
  } as unknown as ActaEntregaPdfAssets;

  return new ActaEntregaPdfDocumentsService(
    repository,
    { renderMany } as ActaEntregaPdfRenderer,
    assets,
  );
}

type ActaEntregaRenderMany = ActaEntregaPdfRenderer["renderMany"];

describe("ActaEntregaPdfDocumentsService", () => {
  it("rejects when the renderer returns fewer PDFs than documents", async () => {
    const service = build(async (documents) => documents.slice(1).map(() => Buffer.from("pdf")));

    await assert.rejects(
      async () => {
        for await (const _document of service.generate([record(1), record(2)])) {
          // consume
        }
      },
      (error: unknown) =>
        error instanceof InternalServerErrorException &&
        error.message === "No fue posible generar las actas de entrega.",
    );
  });

  it("yields one document per record when the renderer is complete", async () => {
    const service = build(async (documents) => documents.map(() => Buffer.from("pdf")));
    const paths: string[] = [];

    for await (const document of service.generate([record(1), record(2)])) {
      paths.push(document.path);
    }

    assert.equal(paths.length, 2);
  });
});
