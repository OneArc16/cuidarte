import { Module } from "@nestjs/common";

import { DatabaseModule } from "../../database/database.module";
import { AuthModule } from "../auth/auth.module";
import { ActaEntregaService } from "./application/acta-entrega.service";
import { ACTA_ENTREGA_REPOSITORY } from "./domain/acta-entrega.repository";
import { DrizzleActaEntregaRepository } from "./infrastructure/drizzle-acta-entrega.repository";
import { ActaEntregaController } from "./presentation/acta-entrega.controller";

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [ActaEntregaController],
  providers: [
    ActaEntregaService,
    {
      provide: ACTA_ENTREGA_REPOSITORY,
      useClass: DrizzleActaEntregaRepository,
    },
  ],
})
export class ActaEntregaModule {}
