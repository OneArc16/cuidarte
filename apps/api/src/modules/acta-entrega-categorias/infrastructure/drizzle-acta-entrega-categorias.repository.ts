import { Injectable } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";

import { DatabaseService } from "../../../database/database.service";
import { actaEntregaCategorias, auditLogs } from "../../../database/schema";
import {
  type ActaEntregaCategoriaRecord,
  type CreateActaEntregaCategoriaCommand,
  type FindActaEntregaCategoriasQuery,
  type UpdateActaEntregaCategoriaCommand,
  type UpdateActaEntregaCategoriaStatusCommand,
} from "../domain/acta-entrega-categoria.types";
import { type ActaEntregaCategoriasRepository } from "../domain/acta-entrega-categorias.repository";

@Injectable()
export class DrizzleActaEntregaCategoriasRepository implements ActaEntregaCategoriasRepository {
  constructor(private readonly database: DatabaseService) {}

  async findMany(query: FindActaEntregaCategoriasQuery): Promise<ActaEntregaCategoriaRecord[]> {
    const conditions =
      query.tenantId === null ? [] : [eq(actaEntregaCategorias.tenantId, query.tenantId)];

    if (!query.includeInactive) {
      conditions.push(eq(actaEntregaCategorias.isActive, true));
    }

    const baseQuery = this.database.db.select(this.getSelection()).from(actaEntregaCategorias);

    if (conditions.length === 0) {
      return await baseQuery.orderBy(asc(actaEntregaCategorias.name));
    }

    return await baseQuery.where(and(...conditions)).orderBy(asc(actaEntregaCategorias.name));
  }

  async findById(id: string): Promise<ActaEntregaCategoriaRecord | null> {
    const [row] = await this.database.db
      .select(this.getSelection())
      .from(actaEntregaCategorias)
      .where(eq(actaEntregaCategorias.id, id))
      .limit(1);

    return row ?? null;
  }

  async findByTenantAndNormalizedName(
    tenantId: string,
    normalizedName: string,
  ): Promise<ActaEntregaCategoriaRecord | null> {
    const [row] = await this.database.db
      .select(this.getSelection())
      .from(actaEntregaCategorias)
      .where(
        and(
          eq(actaEntregaCategorias.tenantId, tenantId),
          eq(actaEntregaCategorias.normalizedName, normalizedName),
        ),
      )
      .limit(1);

    return row ?? null;
  }

  async create(command: CreateActaEntregaCategoriaCommand): Promise<ActaEntregaCategoriaRecord> {
    return await this.database.db.transaction(async (tx) => {
      const now = new Date();
      const [created] = await tx
        .insert(actaEntregaCategorias)
        .values({
          tenantId: command.tenantId,
          name: command.name,
          normalizedName: command.normalizedName,
          createdByUserId: command.actorUserId,
          createdAt: now,
          updatedAt: now,
        })
        .returning(this.getSelection());

      if (created === undefined) {
        throw new Error("No fue posible crear la categoría de acta de entrega.");
      }

      await tx.insert(auditLogs).values({
        actorUserId: command.actorUserId,
        action: "actas-entrega.categoria.created",
        targetTenantId: command.tenantId,
        summary: `Categoría de acta de entrega creada: ${command.name}`,
        metadata: { categoriaId: created.id, name: command.name, isActive: true },
      });

      return created;
    });
  }

  async update(command: UpdateActaEntregaCategoriaCommand): Promise<ActaEntregaCategoriaRecord> {
    return await this.database.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(actaEntregaCategorias)
        .set({
          name: command.name,
          normalizedName: command.normalizedName,
          updatedAt: new Date(),
        })
        .where(eq(actaEntregaCategorias.id, command.id))
        .returning(this.getSelection());

      if (updated === undefined) {
        throw new Error("No fue posible actualizar la categoría de acta de entrega.");
      }

      await tx.insert(auditLogs).values({
        actorUserId: command.actorUserId,
        action: "actas-entrega.categoria.updated",
        targetTenantId: updated.tenantId,
        summary: `Categoría de acta de entrega actualizada: ${command.name}`,
        metadata: { categoriaId: updated.id, name: command.name },
      });

      return updated;
    });
  }

  async updateStatus(
    command: UpdateActaEntregaCategoriaStatusCommand,
  ): Promise<ActaEntregaCategoriaRecord> {
    return await this.database.db.transaction(async (tx) => {
      const now = new Date();
      const [updated] = await tx
        .update(actaEntregaCategorias)
        .set({
          isActive: command.isActive,
          updatedAt: now,
          deactivatedAt: command.isActive ? null : now,
        })
        .where(eq(actaEntregaCategorias.id, command.id))
        .returning(this.getSelection());

      if (updated === undefined) {
        throw new Error("No fue posible actualizar el estado de la categoría de acta de entrega.");
      }

      await tx.insert(auditLogs).values({
        actorUserId: command.actorUserId,
        action: command.isActive
          ? "actas-entrega.categoria.activated"
          : "actas-entrega.categoria.deactivated",
        targetTenantId: updated.tenantId,
        summary: `Categoría de acta de entrega ${command.isActive ? "activada" : "desactivada"}: ${updated.name}`,
        metadata: { categoriaId: updated.id, name: updated.name, isActive: command.isActive },
      });

      return updated;
    });
  }

  private getSelection() {
    return {
      id: actaEntregaCategorias.id,
      tenantId: actaEntregaCategorias.tenantId,
      name: actaEntregaCategorias.name,
      normalizedName: actaEntregaCategorias.normalizedName,
      isActive: actaEntregaCategorias.isActive,
      createdAt: actaEntregaCategorias.createdAt,
      updatedAt: actaEntregaCategorias.updatedAt,
      deactivatedAt: actaEntregaCategorias.deactivatedAt,
    };
  }
}
