import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { type FastifyReply } from "fastify";
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import {
  actaEntregaAdultoOptionsQuerySchema,
  actaEntregaAdultoOptionsResponseSchema,
  actaEntregaCategoriaOptionsQuerySchema,
  actaEntregaCategoriaOptionsResponseSchema,
  actaEntregaDetailSchema,
  actaEntregaExportQuerySchema,
  actaEntregaListQuerySchema,
  actaEntregaListResponseSchema,
  actaEntregaTenantOptionsResponseSchema,
  createActaEntregaBatchRequestSchema,
  createActaEntregaBatchResponseSchema,
  deleteActaEntregaRecordsRequestSchema,
  deleteActaEntregaRecordsResponseSchema,
  deleteActaEntregaResponseSchema,
  updateActaEntregaRequestSchema,
} from "@cuidarte/contracts";
import { z } from "zod";

import { buildContentDisposition } from "../../../common/content-disposition";
import { parseZodSchema } from "../../../common/parse-zod-schema";
import { type AuthenticatedRequest } from "../../auth/authenticated-request";
import { SessionGuard } from "../../auth/session.guard";
import { ActaEntregaExportService } from "../application/acta-entrega-export.service";
import { ActaEntregaService } from "../application/acta-entrega.service";

const recordIdParamSchema = z.uuid();

@ApiTags("actas-entrega")
@Controller("actas-entrega")
@UseGuards(SessionGuard)
export class ActaEntregaController {
  constructor(
    private readonly actaEntregaService: ActaEntregaService,
    private readonly actaEntregaExportService: ActaEntregaExportService,
  ) {}

  @Get()
  @ApiOkResponse({ description: "Listado de actas de entrega." })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  @ApiForbiddenResponse({ description: "El usuario no tiene permisos para consultar actas." })
  async listActas(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsedQuery = parseZodSchema(actaEntregaListQuerySchema, query);
    const actas = await this.actaEntregaService.listActas(parsedQuery, request.currentUser);

    return actaEntregaListResponseSchema.parse({ actas });
  }

  @Get("export.zip")
  @ApiOkResponse({ description: "ZIP con un PDF por acta, separado por carpetas de categoria." })
  @ApiBadRequestResponse({ description: "Filtros invalidos o demasiadas actas." })
  @ApiForbiddenResponse({ description: "El usuario no tiene permisos para exportar actas." })
  @ApiNotFoundResponse({ description: "No hay actas para descargar." })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  @ApiProduces("application/zip", "application/pdf")
  async exportActas(
    @Query() query: unknown,
    @Req() request: AuthenticatedRequest,
    @Res() reply: FastifyReply,
  ) {
    const parsedQuery = parseZodSchema(actaEntregaExportQuerySchema, query);
    const file = await this.actaEntregaExportService.exportZip(parsedQuery, request.currentUser);

    reply.header("Content-Type", file.contentType);
    reply.header("Content-Disposition", buildContentDisposition("attachment", file.filename));

    return reply.send(file.buffer);
  }

  @Get("tenant-options")
  @ApiOkResponse({ description: "Centros activos disponibles para super admin." })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  async listTenantOptions(@Req() request: AuthenticatedRequest) {
    const tenants = await this.actaEntregaService.listTenantOptions(request.currentUser);

    return actaEntregaTenantOptionsResponseSchema.parse({ tenants });
  }

  @Get("categoria-options")
  @ApiOkResponse({ description: "Categorias activas del centro." })
  @ApiBadRequestResponse({ description: "Se requiere seleccionar un centro." })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  async listCategoriaOptions(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsedQuery = parseZodSchema(actaEntregaCategoriaOptionsQuerySchema, query);
    const categorias = await this.actaEntregaService.listCategoriaOptions(
      parsedQuery,
      request.currentUser,
    );

    return actaEntregaCategoriaOptionsResponseSchema.parse({ categorias });
  }

  @Get("adultos-mayores-options")
  @ApiOkResponse({ description: "Adultos mayores activos en el programa en la fecha." })
  @ApiBadRequestResponse({ description: "Se requiere seleccionar un centro o una fecha valida." })
  @ApiForbiddenResponse({
    description: "El usuario no puede consultar adultos mayores de otro centro.",
  })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  async searchAdultosMayoresOptions(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsedQuery = parseZodSchema(actaEntregaAdultoOptionsQuerySchema, query);
    const adultosMayores = await this.actaEntregaService.searchAdultosMayoresOptions(
      parsedQuery,
      request.currentUser,
    );

    return actaEntregaAdultoOptionsResponseSchema.parse({ adultosMayores });
  }

  @Post()
  @ApiOkResponse({ description: "Actas de entrega creadas." })
  @ApiBadRequestResponse({ description: "Solicitud invalida." })
  @ApiForbiddenResponse({ description: "El usuario no tiene permisos para crear actas." })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  async createBatch(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const command = parseZodSchema(createActaEntregaBatchRequestSchema, body);
    const response = await this.actaEntregaService.createBatch(command, request.currentUser);

    return createActaEntregaBatchResponseSchema.parse(response);
  }

  @Get(":id")
  @ApiOkResponse({ description: "Detalle editable de un acta de entrega." })
  @ApiNotFoundResponse({ description: "Acta no encontrada." })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  async getActa(@Param("id") idParam: string, @Req() request: AuthenticatedRequest) {
    const id = parseZodSchema(recordIdParamSchema, idParam);
    const record = await this.actaEntregaService.getActa(id, request.currentUser);

    return actaEntregaDetailSchema.parse(record);
  }

  @Patch(":id")
  @ApiOkResponse({ description: "Acta de entrega actualizada." })
  @ApiBadRequestResponse({ description: "Solicitud invalida." })
  @ApiNotFoundResponse({ description: "Acta no encontrada." })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  async updateActa(
    @Param("id") idParam: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const id = parseZodSchema(recordIdParamSchema, idParam);
    const command = parseZodSchema(updateActaEntregaRequestSchema, body);
    const record = await this.actaEntregaService.updateActa(id, command, request.currentUser);

    return actaEntregaDetailSchema.parse(record);
  }

  @Delete("bulk")
  @ApiOkResponse({ description: "Actas de entrega eliminadas." })
  @ApiNotFoundResponse({ description: "Una o mas actas no fueron encontradas." })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  async deleteActas(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const command = parseZodSchema(deleteActaEntregaRecordsRequestSchema, body);
    const result = await this.actaEntregaService.deleteActas(
      command.recordIds,
      request.currentUser,
    );

    return deleteActaEntregaRecordsResponseSchema.parse({ success: true, ...result });
  }

  @Delete(":id")
  @ApiOkResponse({ description: "Acta de entrega eliminada." })
  @ApiNotFoundResponse({ description: "Acta no encontrada." })
  @ApiUnauthorizedResponse({ description: "Sesion requerida." })
  async deleteActa(@Param("id") idParam: string, @Req() request: AuthenticatedRequest) {
    const id = parseZodSchema(recordIdParamSchema, idParam);
    await this.actaEntregaService.deleteActa(id, request.currentUser);

    return deleteActaEntregaResponseSchema.parse({ success: true });
  }
}
