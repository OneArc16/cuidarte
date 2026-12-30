import {
  type ActaEntregaAdultoOption,
  type ActaEntregaAdultoOptionsQuery,
  type ActaEntregaCategoriaOption,
  type ActaEntregaCategoriaOptionsQuery,
  type ActaEntregaDetail,
  type ActaEntregaListItem,
  type ActaEntregaListQuery,
  type ActaEntregaTenantOption,
  type AuthUser,
  type CreateActaEntregaBatchRequest,
  type UpdateActaEntregaRequest,
  actaEntregaAdultoOptionSchema,
  actaEntregaCategoriaOptionSchema,
  actaEntregaDetailSchema,
  actaEntregaListItemSchema,
  actaEntregaTenantOptionSchema,
} from "@cuidarte/contracts";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { assertAdultoMayorRecordDateAllowed } from "../../adultos-mayores/domain/adulto-mayor-status-policy";
import {
  ACTA_ENTREGA_REPOSITORY,
  type ActaEntregaRepository,
} from "../domain/acta-entrega.repository";
import { type ActaEntregaRecord, type ActaEntregaScope } from "../domain/acta-entrega.types";
import {
  canAccessActaEntrega,
  canDeleteActaEntrega,
  canManageActaEntrega,
  resolveActaEntregaScope,
  resolveActaEntregaTenantForCreate,
} from "../domain/actas-entrega.policy";

const CATEGORIA_UNAVAILABLE_MESSAGE = "La categoría seleccionada no está disponible.";

@Injectable()
export class ActaEntregaService {
  constructor(
    @Inject(ACTA_ENTREGA_REPOSITORY)
    private readonly actaEntregaRepository: ActaEntregaRepository,
  ) {}

  async listActas(query: ActaEntregaListQuery, actor: AuthUser): Promise<ActaEntregaListItem[]> {
    const records = await this.findAccessibleRecords(query, actor);

    return records.map((record) => this.toListItem(record, actor));
  }

  /** Scoped and filtered records shared by the list endpoint and the export. */
  async findAccessibleRecords(
    query: ActaEntregaListQuery,
    actor: AuthUser,
  ): Promise<ActaEntregaRecord[]> {
    this.ensureCanAccess(actor);
    const scope = this.resolveScopeOrThrow(actor);
    const effectiveTenantId = this.resolveListTenantId(scope, query.tenantId);

    return await this.actaEntregaRepository.findMany({
      search: query.search,
      deliveryMonth: query.deliveryMonth,
      tenantId: effectiveTenantId,
      scope,
    });
  }

  /**
   * Records of one tenant for background jobs, whose synthetic actor carries no
   * permissions. The caller (reports pipeline) already authorized the requester.
   */
  async findRecordsForTenant(query: {
    tenantId: string;
    deliveryMonth: string | null;
    search: string | null;
    categoriaId?: string | null;
  }): Promise<ActaEntregaRecord[]> {
    const records = await this.actaEntregaRepository.findMany({
      search: query.search,
      deliveryMonth: query.deliveryMonth,
      tenantId: query.tenantId,
      scope: { type: "tenant", tenantId: query.tenantId },
    });

    return query.categoriaId
      ? records.filter((record) => record.categoriaId === query.categoriaId)
      : records;
  }

  async listTenantOptions(actor: AuthUser): Promise<ActaEntregaTenantOption[]> {
    this.ensureCanAccess(actor);

    if (actor.role !== "super_admin") {
      return [];
    }

    const tenants = await this.actaEntregaRepository.findTenantOptions();

    return tenants.map((tenant) => actaEntregaTenantOptionSchema.parse(tenant));
  }

  async listCategoriaOptions(
    query: ActaEntregaCategoriaOptionsQuery,
    actor: AuthUser,
  ): Promise<ActaEntregaCategoriaOption[]> {
    if (!canAccessActaEntrega(actor) && !canManageActaEntrega(actor)) {
      throw new ForbiddenException("No tienes permisos para consultar actas de entrega.");
    }

    const tenantId = this.resolveTenantIdForSelection(actor, query.tenantId);
    const categorias = await this.actaEntregaRepository.findActiveCategorias(tenantId);

    return categorias.map((categoria) =>
      actaEntregaCategoriaOptionSchema.parse({ id: categoria.id, name: categoria.name }),
    );
  }

  async searchAdultosMayoresOptions(
    query: ActaEntregaAdultoOptionsQuery,
    actor: AuthUser,
  ): Promise<ActaEntregaAdultoOption[]> {
    this.ensureCanManage(actor);
    const tenantId = this.resolveTenantIdForSelection(actor, query.tenantId);
    const records = await this.actaEntregaRepository.searchAdultosMayoresOptions({
      tenantId,
      deliveryDate: query.deliveryDate,
      search: query.search,
      limit: query.limit,
    });

    return records.map((record) => actaEntregaAdultoOptionSchema.parse(record));
  }

  async createBatch(
    command: CreateActaEntregaBatchRequest,
    actor: AuthUser,
  ): Promise<{ createdCount: number }> {
    this.ensureCanManage(actor);
    const tenantId = this.resolveTenantIdForCreate(actor, command.tenantId);
    const categoria = await this.actaEntregaRepository.findCategoriaById(
      tenantId,
      command.categoriaId,
    );

    if (categoria === null || !categoria.isActive) {
      throw new BadRequestException(CATEGORIA_UNAVAILABLE_MESSAGE);
    }

    const adultosMayores = await this.actaEntregaRepository.findAdultosMayoresByIds(
      tenantId,
      command.adultoMayorIds,
    );

    if (adultosMayores.length !== new Set(command.adultoMayorIds).size) {
      throw new BadRequestException(
        "Selecciona adultos mayores validos del centro para registrar el acta de entrega.",
      );
    }

    for (const adultoMayor of adultosMayores) {
      assertAdultoMayorRecordDateAllowed({
        status: adultoMayor.status,
        deathDate: adultoMayor.deathDate,
        programPeriods: adultoMayor.programPeriods,
        recordDate: command.deliveryDate,
      });
    }

    const createdCount = await this.actaEntregaRepository.createMany({
      tenantId,
      actorUserId: actor.id,
      categoriaId: command.categoriaId,
      deliveryDate: command.deliveryDate,
      description: command.description,
      adultoMayorIds: command.adultoMayorIds,
    });

    return { createdCount };
  }

  async getActa(id: string, actor: AuthUser): Promise<ActaEntregaDetail> {
    this.ensureCanAccess(actor);
    const scope = this.resolveScopeOrThrow(actor);
    const record = await this.actaEntregaRepository.findById({ id, scope });

    if (record === null) {
      throw new NotFoundException("Acta de entrega no encontrada.");
    }

    return this.toDetail(record, actor);
  }

  async updateActa(
    id: string,
    command: UpdateActaEntregaRequest,
    actor: AuthUser,
  ): Promise<ActaEntregaDetail> {
    this.ensureCanManage(actor);
    const scope = this.resolveScopeOrThrow(actor);
    const currentRecord = await this.actaEntregaRepository.findById({ id, scope });

    if (currentRecord === null) {
      throw new NotFoundException("Acta de entrega no encontrada.");
    }

    if (command.categoriaId !== currentRecord.categoriaId) {
      const categoria = await this.actaEntregaRepository.findCategoriaById(
        currentRecord.tenantId,
        command.categoriaId,
      );

      if (categoria === null || !categoria.isActive) {
        throw new BadRequestException(CATEGORIA_UNAVAILABLE_MESSAGE);
      }
    }

    const adultoMayor = await this.actaEntregaRepository.findAdultoMayorById({
      adultoMayorId: currentRecord.adultoMayorId,
      scope,
    });

    if (adultoMayor === null) {
      throw new NotFoundException("Adulto mayor no encontrado.");
    }

    assertAdultoMayorRecordDateAllowed({
      status: adultoMayor.status,
      deathDate: adultoMayor.deathDate,
      // An existing record keeps its date valid; the program only constrains a new date.
      programPeriods:
        command.deliveryDate === currentRecord.deliveryDate
          ? undefined
          : adultoMayor.programPeriods,
      recordDate: command.deliveryDate,
    });

    const updatedRecord = await this.actaEntregaRepository.update({
      id,
      actorUserId: actor.id,
      categoriaId: command.categoriaId,
      deliveryDate: command.deliveryDate,
      description: command.description,
    });

    return this.toDetail(updatedRecord, actor);
  }

  async deleteActa(id: string, actor: AuthUser): Promise<void> {
    this.ensureCanDelete(actor);
    const scope = this.resolveScopeOrThrow(actor);
    const deletedRecord = await this.actaEntregaRepository.delete({
      id,
      actorUserId: actor.id,
      scope,
    });

    if (deletedRecord === null) {
      throw new NotFoundException("Acta de entrega no encontrada.");
    }
  }

  async deleteActas(ids: string[], actor: AuthUser): Promise<{ deletedCount: number }> {
    this.ensureCanDelete(actor);
    const scope = this.resolveScopeOrThrow(actor);
    const deletedRecords = await this.actaEntregaRepository.deleteMany({
      ids,
      actorUserId: actor.id,
      scope,
    });

    if (deletedRecords === null) {
      throw new NotFoundException("Una o más actas de entrega no fueron encontradas.");
    }

    return { deletedCount: deletedRecords.length };
  }

  private resolveScopeOrThrow(actor: AuthUser): ActaEntregaScope {
    const scope = resolveActaEntregaScope(actor);

    if (scope === null) {
      throw new ForbiddenException("No tienes un centro asociado para consultar actas de entrega.");
    }

    return scope;
  }

  private ensureCanAccess(actor: Pick<AuthUser, "role" | "permissions">) {
    if (!canAccessActaEntrega(actor)) {
      throw new ForbiddenException("No tienes permisos para consultar actas de entrega.");
    }
  }

  private ensureCanManage(actor: Pick<AuthUser, "role" | "permissions">) {
    if (!canManageActaEntrega(actor)) {
      throw new ForbiddenException("No tienes permisos para crear o editar actas de entrega.");
    }
  }

  private ensureCanDelete(actor: Pick<AuthUser, "role" | "permissions">) {
    if (!canDeleteActaEntrega(actor)) {
      throw new ForbiddenException("No tienes permisos para eliminar actas de entrega.");
    }
  }

  private resolveListTenantId(scope: ActaEntregaScope, requestedTenantId: string | null) {
    if (scope.type === "all") {
      return requestedTenantId;
    }

    if (requestedTenantId !== null && requestedTenantId !== scope.tenantId) {
      throw new ForbiddenException("No puedes consultar actas de entrega de otro centro.");
    }

    return scope.tenantId;
  }

  private resolveTenantIdForSelection(actor: AuthUser, requestedTenantId: string | null): string {
    if (actor.role === "super_admin") {
      if (requestedTenantId === null) {
        throw new BadRequestException("Selecciona el centro para consultar actas de entrega.");
      }

      return requestedTenantId;
    }

    if (actor.tenantId === null) {
      throw new ForbiddenException("No tienes un centro asociado para gestionar actas de entrega.");
    }

    if (requestedTenantId !== null && requestedTenantId !== actor.tenantId) {
      throw new ForbiddenException("No puedes consultar datos de otro centro.");
    }

    return actor.tenantId;
  }

  private resolveTenantIdForCreate(actor: AuthUser, requestedTenantId: string | null): string {
    const tenantId = resolveActaEntregaTenantForCreate(actor, requestedTenantId);

    if (tenantId === null) {
      throw new BadRequestException("Selecciona el centro en el que se registrará el acta.");
    }

    if (
      actor.role !== "super_admin" &&
      requestedTenantId !== null &&
      requestedTenantId !== tenantId
    ) {
      throw new ForbiddenException("No puedes registrar actas en un centro diferente al tuyo.");
    }

    return tenantId;
  }

  private toListItem(
    record: ActaEntregaRecord,
    actor: Pick<AuthUser, "role" | "permissions">,
  ): ActaEntregaListItem {
    return actaEntregaListItemSchema.parse({
      id: record.id,
      tenantId: record.tenantId,
      tenantName: record.tenantName,
      adultoMayorId: record.adultoMayorId,
      documentNumber: record.documentNumber,
      fullName: record.fullName,
      categoriaId: record.categoriaId,
      categoriaName: record.categoriaName,
      deliveryDate: record.deliveryDate,
      description: record.description,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
      canDelete: canDeleteActaEntrega(actor),
    });
  }

  private toDetail(
    record: ActaEntregaRecord,
    actor: Pick<AuthUser, "role" | "permissions">,
  ): ActaEntregaDetail {
    return actaEntregaDetailSchema.parse(this.toListItem(record, actor));
  }
}
