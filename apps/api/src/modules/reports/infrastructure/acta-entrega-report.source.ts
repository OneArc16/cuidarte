import { Injectable } from "@nestjs/common";
import { type AuthUser } from "@cuidarte/contracts";

import { ActaEntregaPdfDocumentsService } from "../../acta-entrega/application/acta-entrega-pdf-documents.service";
import { ActaEntregaService } from "../../acta-entrega/application/acta-entrega.service";
import {
  type ReportAvailability,
  type ReportDocument,
  type ReportJobRecord,
  type ReportScope,
  type ReportSource,
} from "../domain/report.types";

@Injectable()
export class ActaEntregaReportSource implements ReportSource {
  constructor(
    private readonly actaEntregaService: ActaEntregaService,
    private readonly pdfDocuments: ActaEntregaPdfDocumentsService,
  ) {}

  async count(
    scope: ReportScope,
    period: string,
    filters?: ReportJobRecord["activityFilters"],
  ): Promise<ReportAvailability> {
    const records = await this.findRecords(scope.tenantId, period, filters);

    return {
      ...scope,
      type: "ACTAS_ENTREGA",
      period,
      availableDocuments: records.length,
      generatedDocuments: records.length,
      importedDocuments: 0,
    };
  }

  async *documents(
    scope: ReportScope,
    period: string,
    _actor: AuthUser,
    filters?: ReportJobRecord["activityFilters"],
  ): AsyncIterable<ReportDocument> {
    const records = await this.findRecords(scope.tenantId, period, filters);

    for await (const document of this.pdfDocuments.generate(records)) {
      yield {
        filename: document.path,
        buffer: document.buffer,
        contentType: "application/pdf",
      };
    }
  }

  private async findRecords(
    tenantId: string,
    period: string,
    filters?: ReportJobRecord["activityFilters"],
  ) {
    return await this.actaEntregaService.findRecordsForTenant({
      tenantId,
      deliveryMonth: period === "ALL" ? null : period,
      search: filters?.search ?? null,
      categoriaId: filters?.categoriaId ?? null,
    });
  }
}
