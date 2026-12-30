import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiConflictResponse, ApiForbiddenResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import {
  actaEntregaCategoriaResponseSchema,
  actaEntregaCategoriasListQuerySchema,
  actaEntregaCategoriasListResponseSchema,
  createActaEntregaCategoriaRequestSchema,
  updateActaEntregaCategoriaRequestSchema,
  updateActaEntregaCategoriaStatusRequestSchema,
} from "@cuidarte/contracts";
import { z } from "zod";

import { parseZodSchema } from "../../../common/parse-zod-schema";
import { type AuthenticatedRequest } from "../../auth/authenticated-request";
import { RolesGuard } from "../../auth/roles.guard";
import { SessionGuard } from "../../auth/session.guard";
import { ActaEntregaCategoriasService } from "../application/acta-entrega-categorias.service";

const recordIdParamSchema = z.uuid();

@ApiTags("acta-entrega-categorias")
@Controller("acta-entrega-categorias")
@UseGuards(SessionGuard, RolesGuard)
export class ActaEntregaCategoriasController {
  constructor(private readonly categoriasService: ActaEntregaCategoriasService) {}

  @Get()
  @ApiOkResponse({ description: "Listado de categorías de actas de entrega." })
  @ApiForbiddenResponse({ description: "El usuario no tiene permisos." })
  async list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsedQuery = parseZodSchema(actaEntregaCategoriasListQuerySchema, query);
    const categorias = await this.categoriasService.list(parsedQuery, request.currentUser);

    return actaEntregaCategoriasListResponseSchema.parse({ categorias });
  }

  @Post()
  @ApiOkResponse({ description: "Categoría creada." })
  @ApiConflictResponse({ description: "Nombre duplicado en el centro." })
  @ApiForbiddenResponse({ description: "El usuario no tiene permisos." })
  async create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const command = parseZodSchema(createActaEntregaCategoriaRequestSchema, body);
    const categoria = await this.categoriasService.create(command, request.currentUser);

    return actaEntregaCategoriaResponseSchema.parse({ categoria });
  }

  @Patch(":id")
  @ApiOkResponse({ description: "Categoría actualizada." })
  @ApiConflictResponse({ description: "Nombre duplicado en el centro." })
  @ApiForbiddenResponse({ description: "El usuario no tiene permisos." })
  async update(
    @Param("id") id: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const categoriaId = parseZodSchema(recordIdParamSchema, id);
    const command = parseZodSchema(updateActaEntregaCategoriaRequestSchema, body);
    const categoria = await this.categoriasService.update(
      categoriaId,
      command,
      request.currentUser,
    );

    return actaEntregaCategoriaResponseSchema.parse({ categoria });
  }

  @Patch(":id/status")
  @ApiOkResponse({ description: "Estado de la categoría actualizado." })
  @ApiForbiddenResponse({ description: "El usuario no tiene permisos." })
  async updateStatus(
    @Param("id") id: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const categoriaId = parseZodSchema(recordIdParamSchema, id);
    const command = parseZodSchema(updateActaEntregaCategoriaStatusRequestSchema, body);
    const categoria = await this.categoriasService.updateStatus(
      categoriaId,
      command,
      request.currentUser,
    );

    return actaEntregaCategoriaResponseSchema.parse({ categoria });
  }
}
