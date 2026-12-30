import {
  type ActaEntregaCategoria,
  type ActaEntregaCategoriasListQuery,
  type AuthUser,
  type CreateActaEntregaCategoriaRequest,
  type UpdateActaEntregaCategoriaRequest,
  type UpdateActaEntregaCategoriaStatusRequest,
  actaEntregaCategoriaSchema,
} from "@cuidarte/contracts";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { normalizeActividadGrupalTipoName } from "../../actividad-grupal-tipos/domain/actividad-grupal-tipo-normalization";
import {
  canManageActaEntregaCategorias,
  canViewActaEntregaCategorias,
  resolveActaEntregaCategoriaTenantId,
} from "../domain/acta-entrega-categoria.policy";
import { type ActaEntregaCategoriaRecord } from "../domain/acta-entrega-categoria.types";
import {
  ACTA_ENTREGA_CATEGORIAS_REPOSITORY,
  type ActaEntregaCategoriasRepository,
} from "../domain/acta-entrega-categorias.repository";

const DUPLICATE_NAME_MESSAGE = "Ya existe una categoría con ese nombre.";

@Injectable()
export class ActaEntregaCategoriasService {
  constructor(
    @Inject(ACTA_ENTREGA_CATEGORIAS_REPOSITORY)
    private readonly categoriasRepository: ActaEntregaCategoriasRepository,
  ) {}

  async list(
    query: ActaEntregaCategoriasListQuery,
    actor: AuthUser,
  ): Promise<ActaEntregaCategoria[]> {
    if (!canViewActaEntregaCategorias(actor)) {
      throw new ForbiddenException("No tienes permisos para consultar categorías.");
    }

    const tenantId =
      actor.role === "super_admin"
        ? query.tenantId
        : this.resolveOwnTenantId(actor, query.tenantId);
    const records = await this.categoriasRepository.findMany({
      tenantId,
      includeInactive: query.includeInactive,
    });

    return records.map((record) => this.toResponse(record));
  }

  async create(
    command: CreateActaEntregaCategoriaRequest,
    actor: AuthUser,
  ): Promise<ActaEntregaCategoria> {
    this.ensureCanManage(actor);

    const tenantId = this.resolveOwnTenantId(actor, command.tenantId);
    const normalizedName = normalizeActividadGrupalTipoName(command.name);

    if (normalizedName === "") {
      throw new BadRequestException("Escribe el nombre de la categoría.");
    }

    await this.assertNameAvailable(tenantId, normalizedName, null);

    const record = await this.categoriasRepository.create({
      tenantId,
      actorUserId: actor.id,
      name: command.name.trim(),
      normalizedName,
    });

    return this.toResponse(record);
  }

  async update(
    id: string,
    command: UpdateActaEntregaCategoriaRequest,
    actor: AuthUser,
  ): Promise<ActaEntregaCategoria> {
    const current = await this.findAccessibleOrThrow(id, actor);
    const normalizedName = normalizeActividadGrupalTipoName(command.name);

    if (normalizedName === "") {
      throw new BadRequestException("Escribe el nombre de la categoría.");
    }

    await this.assertNameAvailable(current.tenantId, normalizedName, id);

    const record = await this.categoriasRepository.update({
      id,
      actorUserId: actor.id,
      name: command.name.trim(),
      normalizedName,
    });

    return this.toResponse(record);
  }

  async updateStatus(
    id: string,
    command: UpdateActaEntregaCategoriaStatusRequest,
    actor: AuthUser,
  ): Promise<ActaEntregaCategoria> {
    const current = await this.findAccessibleOrThrow(id, actor);

    if (current.isActive === command.isActive) {
      return this.toResponse(current);
    }

    const record = await this.categoriasRepository.updateStatus({
      id,
      actorUserId: actor.id,
      isActive: command.isActive,
    });

    return this.toResponse(record);
  }

  private async findAccessibleOrThrow(
    id: string,
    actor: AuthUser,
  ): Promise<ActaEntregaCategoriaRecord> {
    this.ensureCanManage(actor);

    const record = await this.categoriasRepository.findById(id);

    if (record === null) {
      throw new NotFoundException("La categoría no fue encontrada.");
    }

    const tenantId = resolveActaEntregaCategoriaTenantId(actor, record.tenantId);

    if (tenantId === null || tenantId !== record.tenantId) {
      throw new ForbiddenException("No puedes administrar categorías de otro centro.");
    }

    return record;
  }

  private resolveOwnTenantId(actor: AuthUser, requestedTenantId: string | null): string {
    const tenantId = resolveActaEntregaCategoriaTenantId(actor, requestedTenantId);

    if (tenantId === null) {
      throw new BadRequestException("Selecciona el centro.");
    }

    if (
      actor.role !== "super_admin" &&
      requestedTenantId !== null &&
      requestedTenantId !== tenantId
    ) {
      throw new ForbiddenException("No puedes administrar categorías de otro centro.");
    }

    return tenantId;
  }

  private ensureCanManage(actor: AuthUser): void {
    if (!canManageActaEntregaCategorias(actor)) {
      throw new ForbiddenException("No tienes permisos para administrar categorías.");
    }
  }

  private async assertNameAvailable(
    tenantId: string,
    normalizedName: string,
    ignoredId: string | null,
  ): Promise<void> {
    const existing = await this.categoriasRepository.findByTenantAndNormalizedName(
      tenantId,
      normalizedName,
    );

    if (existing !== null && existing.id !== ignoredId) {
      throw new ConflictException(DUPLICATE_NAME_MESSAGE);
    }
  }

  private toResponse(record: ActaEntregaCategoriaRecord): ActaEntregaCategoria {
    return actaEntregaCategoriaSchema.parse({
      id: record.id,
      tenantId: record.tenantId,
      name: record.name,
      isActive: record.isActive,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
      deactivatedAt: record.deactivatedAt?.toISOString() ?? null,
    });
  }
}
