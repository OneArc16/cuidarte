import { Module } from "@nestjs/common";

import { DatabaseModule } from "../../database/database.module";
import { AuthModule } from "../auth/auth.module";
import { EmpleadosModule } from "../empleados/empleados.module";
import { TenantBrandingModule } from "../tenant-branding/tenant-branding.module";
import { ActaEntregaExportService } from "./application/acta-entrega-export.service";
import { ActaEntregaPdfDocumentsService } from "./application/acta-entrega-pdf-documents.service";
import { ActaEntregaService } from "./application/acta-entrega.service";
import {
  ACTA_ENTREGA_PDF_ASSETS,
  ACTA_ENTREGA_PDF_RENDERER,
} from "./domain/acta-entrega-pdf.ports";
import { ACTA_ENTREGA_REPOSITORY } from "./domain/acta-entrega.repository";
import { FileActaEntregaPdfAssets } from "./infrastructure/acta-entrega-pdf-assets";
import { DrizzleActaEntregaRepository } from "./infrastructure/drizzle-acta-entrega.repository";
import { PlaywrightActaEntregaPdfRenderer } from "./infrastructure/playwright-acta-entrega-pdf.renderer";
import { ActaEntregaController } from "./presentation/acta-entrega.controller";

@Module({
  imports: [AuthModule, DatabaseModule, EmpleadosModule, TenantBrandingModule],
  controllers: [ActaEntregaController],
  exports: [ActaEntregaService, ActaEntregaPdfDocumentsService],
  providers: [
    ActaEntregaService,
    ActaEntregaExportService,
    ActaEntregaPdfDocumentsService,
    { provide: ACTA_ENTREGA_PDF_RENDERER, useClass: PlaywrightActaEntregaPdfRenderer },
    { provide: ACTA_ENTREGA_PDF_ASSETS, useClass: FileActaEntregaPdfAssets },
    {
      provide: ACTA_ENTREGA_REPOSITORY,
      useClass: DrizzleActaEntregaRepository,
    },
  ],
})
export class ActaEntregaModule {}
