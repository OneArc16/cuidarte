import { Inject, Injectable, InternalServerErrorException } from "@nestjs/common";

import { buildActaEntregaZipLayout } from "../domain/acta-entrega-export-layout";
import {
  ACTA_ENTREGA_PDF_ASSETS,
  ACTA_ENTREGA_PDF_RENDERER,
  type ActaEntregaPdfAssets,
  type ActaEntregaPdfRenderer,
} from "../domain/acta-entrega-pdf.ports";
import {
  ACTA_ENTREGA_REPOSITORY,
  type ActaEntregaRepository,
} from "../domain/acta-entrega.repository";
import { type ActaEntregaRecord } from "../domain/acta-entrega.types";
import { buildActaEntregaPdfHtml } from "./acta-entrega-pdf-template";

export const ACTA_ENTREGA_PDF_CHUNK_SIZE = 8;

export type ActaEntregaPdfDocument = {
  /** ZIP entry path: `<Categoria>/<cedula> <NOMBRE> <Categoria>.pdf`. */
  path: string;
  buffer: Buffer;
};

/** Builds the acta PDFs shared by the synchronous export and the async report. */
@Injectable()
export class ActaEntregaPdfDocumentsService {
  constructor(
    @Inject(ACTA_ENTREGA_REPOSITORY)
    private readonly actaEntregaRepository: ActaEntregaRepository,
    @Inject(ACTA_ENTREGA_PDF_RENDERER)
    private readonly pdfRenderer: ActaEntregaPdfRenderer,
    @Inject(ACTA_ENTREGA_PDF_ASSETS)
    private readonly pdfAssets: ActaEntregaPdfAssets,
  ) {}

  /**
   * Loads profiles and assets once, then renders the records in chunks and yields each
   * document in layout order as soon as its chunk is ready.
   */
  async *generate(
    records: readonly ActaEntregaRecord[],
    chunkSize: number = ACTA_ENTREGA_PDF_CHUNK_SIZE,
  ): AsyncGenerator<ActaEntregaPdfDocument> {
    if (records.length === 0) {
      return;
    }

    const tenantIds = [...new Set(records.map((record) => record.tenantId))];
    const [profiles, institutionalLogoDataUrl, membreteDataUrl, tenantLogos, directorSignatures] =
      await Promise.all([
        this.actaEntregaRepository.findTenantPdfProfiles(tenantIds),
        this.pdfAssets.getInstitutionalLogoDataUrl(),
        this.pdfAssets.getMembreteDataUrl(),
        Promise.all(
          tenantIds.map(
            async (tenantId) =>
              [tenantId, await this.pdfAssets.getTenantLogoDataUrl(tenantId)] as const,
          ),
        ),
        Promise.all(
          tenantIds.map(
            async (tenantId) =>
              [tenantId, await this.pdfAssets.getDirectorSignatureDataUrl(tenantId)] as const,
          ),
        ),
      ]);
    const directorSignatureByTenantId = new Map(directorSignatures);
    const profileByTenantId = new Map(profiles.map((profile) => [profile.id, profile]));
    const tenantLogoByTenantId = new Map(tenantLogos);
    const layout = buildActaEntregaZipLayout(records);
    const size = Math.max(1, chunkSize);

    for (let start = 0; start < records.length; start += size) {
      const chunk = records.slice(start, start + size);
      const htmlDocuments = chunk.map((record) => {
        const profile = profileByTenantId.get(record.tenantId);

        return buildActaEntregaPdfHtml({
          data: {
            documentNumber: record.documentNumber,
            fullName: record.fullName,
            categoriaName: record.categoriaName,
            deliveryDate: record.deliveryDate,
            description: record.description,
            tenantName: profile?.name ?? record.tenantName,
            tenantCity: profile?.city ?? null,
            tenantDepartment: profile?.department ?? null,
          },
          institutionalLogoDataUrl,
          membreteDataUrl,
          tenantLogoDataUrl: tenantLogoByTenantId.get(record.tenantId) ?? null,
          directorSignatureDataUrl: directorSignatureByTenantId.get(record.tenantId) ?? null,
        });
      });
      const pdfs = await this.pdfRenderer.renderMany(htmlDocuments);

      if (pdfs.length < chunk.length) {
        throw new InternalServerErrorException("No fue posible generar las actas de entrega.");
      }

      for (let index = 0; index < chunk.length; index += 1) {
        yield {
          path: layout[start + index]?.path ?? `acta-${start + index + 1}.pdf`,
          buffer: pdfs[index] as Buffer,
        };
      }
    }
  }
}
