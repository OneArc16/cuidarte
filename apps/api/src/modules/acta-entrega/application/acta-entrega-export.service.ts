import {
  ACTA_ENTREGA_EXPORT_EMPTY_MESSAGE,
  ACTA_ENTREGA_EXPORT_MAX_RECORDS,
  ACTA_ENTREGA_EXPORT_TOO_MANY_MESSAGE,
  type ActaEntregaExportQuery,
  type AuthUser,
} from "@cuidarte/contracts";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import JSZip from "jszip";

import {
  ACTA_ENTREGA_PDF_ASSETS,
  ACTA_ENTREGA_PDF_RENDERER,
  type ActaEntregaPdfAssets,
  type ActaEntregaPdfRenderer,
} from "../domain/acta-entrega-pdf.ports";
import {
  buildActaEntregaPersonZipFilename,
  buildActaEntregaZipFilename,
  buildActaEntregaZipLayout,
} from "../domain/acta-entrega-export-layout";
import {
  ACTA_ENTREGA_REPOSITORY,
  type ActaEntregaRepository,
} from "../domain/acta-entrega.repository";
import { canExportActaEntrega } from "../domain/actas-entrega.policy";
import { buildActaEntregaPdfHtml } from "./acta-entrega-pdf-template";
import { ActaEntregaService } from "./acta-entrega.service";

export type ExportedActasEntregaZip = {
  buffer: Buffer;
  contentType: string;
  filename: string;
};

@Injectable()
export class ActaEntregaExportService {
  constructor(
    private readonly actaEntregaService: ActaEntregaService,
    @Inject(ACTA_ENTREGA_REPOSITORY)
    private readonly actaEntregaRepository: ActaEntregaRepository,
    @Inject(ACTA_ENTREGA_PDF_RENDERER)
    private readonly pdfRenderer: ActaEntregaPdfRenderer,
    @Inject(ACTA_ENTREGA_PDF_ASSETS)
    private readonly pdfAssets: ActaEntregaPdfAssets,
  ) {}

  async exportZip(
    query: ActaEntregaExportQuery,
    actor: AuthUser,
  ): Promise<ExportedActasEntregaZip> {
    if (!canExportActaEntrega(actor)) {
      throw new ForbiddenException("No tienes permisos para descargar actas de entrega.");
    }

    const adultoMayorId = query.adultoMayorId ?? null;
    const accessibleRecords = await this.actaEntregaService.findAccessibleRecords(query, actor);
    const records =
      adultoMayorId === null
        ? accessibleRecords
        : accessibleRecords.filter((record) => record.adultoMayorId === adultoMayorId);

    if (records.length === 0) {
      throw new NotFoundException(ACTA_ENTREGA_EXPORT_EMPTY_MESSAGE);
    }

    if (records.length > ACTA_ENTREGA_EXPORT_MAX_RECORDS) {
      throw new BadRequestException(ACTA_ENTREGA_EXPORT_TOO_MANY_MESSAGE);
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
    const htmlDocuments = records.map((record) => {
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
    const layout = buildActaEntregaZipLayout(records);
    const singlePersonPdf = adultoMayorId !== null && records.length === 1 ? pdfs[0] : undefined;
    const zip = new JSZip();

    layout.forEach((entry, index) => {
      zip.file(entry.path, pdfs[index] ?? Buffer.alloc(0));
    });

    const buffer = singlePersonPdf ?? Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));

    await this.actaEntregaRepository.createExportAudit({
      actorUserId: actor.id,
      targetTenantId: tenantIds.length === 1 ? (tenantIds[0] ?? null) : null,
      deliveryMonth: query.deliveryMonth,
      search: query.search,
      exportedCount: records.length,
      tenantIds,
    });

    if (singlePersonPdf !== undefined) {
      const pdfPath = layout[0]?.path ?? "acta-entrega.pdf";

      return {
        buffer,
        contentType: "application/pdf",
        filename: pdfPath.slice(pdfPath.lastIndexOf("/") + 1),
      };
    }

    const firstRecord = records[0];

    return {
      buffer,
      contentType: "application/zip",
      filename:
        adultoMayorId !== null && firstRecord !== undefined
          ? buildActaEntregaPersonZipFilename(firstRecord)
          : buildActaEntregaZipFilename(query.deliveryMonth),
    };
  }
}
