import { Module } from "@nestjs/common";

import { DatabaseModule } from "../../database/database.module";
import { AuthModule } from "../auth/auth.module";
import { ActaEntregaCategoriasService } from "./application/acta-entrega-categorias.service";
import { ACTA_ENTREGA_CATEGORIAS_REPOSITORY } from "./domain/acta-entrega-categorias.repository";
import { DrizzleActaEntregaCategoriasRepository } from "./infrastructure/drizzle-acta-entrega-categorias.repository";
import { ActaEntregaCategoriasController } from "./presentation/acta-entrega-categorias.controller";

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [ActaEntregaCategoriasController],
  providers: [
    ActaEntregaCategoriasService,
    {
      provide: ACTA_ENTREGA_CATEGORIAS_REPOSITORY,
      useClass: DrizzleActaEntregaCategoriasRepository,
    },
  ],
  exports: [ActaEntregaCategoriasService, ACTA_ENTREGA_CATEGORIAS_REPOSITORY],
})
export class ActaEntregaCategoriasModule {}
