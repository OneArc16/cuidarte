import { Injectable } from "@nestjs/common";
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lt, or, type SQL } from "drizzle-orm";

import { DatabaseService } from "../../../database/database.service";
import {
  actaEntregaCategorias,
  actasEntrega,
  adultosMayores,
  auditLogs,
  tenants,
} from "../../../database/schema";
import {
  adultoMayorActiveInProgramOn,
  selectAdultoMayorProgramPeriods,
} from "../../adultos-mayores/infrastructure/adulto-mayor-program-periods.sql";
import { type ActaEntregaRepository } from "../domain/acta-entrega.repository";
import {
  type ActaEntregaAdultoOptionRecord,
  type ActaEntregaCategoriaRecord,
  type ActaEntregaRecord,
  type ActaEntregaTenantPdfProfileRecord,
  type ActaEntregaScope,
  type ActaEntregaTenantOptionRecord,
  type CreateActaEntregaBatchCommand,
  type CreateActaEntregaExportAuditCommand,
  type DeleteActaEntregaCommand,
  type DeleteActasEntregaCommand,
  type FindActaEntregaAdultoMayorByIdQuery,
  type FindActaEntregaByIdQuery,
  type FindActasEntregaQuery,
  type SearchActaEntregaAdultosOptionsQuery,
  type UpdateActaEntregaCommand,
} from "../domain/acta-entrega.types";

const CREATE_MANY_INSERT_BATCH_SIZE = 1_000;

type ActaEntregaRow = {
  id: string;
  tenantId: string;
  tenantName: string;
  adultoMayorId: string;
  documentNumber: string;
  names: string;
  surnames: string;
  categoriaId: string;
  categoriaName: string;
  deliveryDate: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
};

type ActaEntregaAdultoOptionRow = {
  id: string;
  tenantId: string;
  tenantName: string;
  documentNumber: string;
  names: string;
  surnames: string;
  status?: ActaEntregaAdultoOptionRecord["status"];
  deathDate?: string | null;
  programPeriods?: ActaEntregaAdultoOptionRecord["programPeriods"];
};

@Injectable()
export class DrizzleActaEntregaRepository implements ActaEntregaRepository {
  constructor(private readonly database: DatabaseService) {}

  async findMany(query: FindActasEntregaQuery): Promise<ActaEntregaRecord[]> {
    const rows = await this.baseSelect(this.database.db)
      .where(this.buildWhere(query))
      .orderBy(
        desc(actasEntrega.deliveryDate),
        asc(adultosMayores.surnames),
        asc(adultosMayores.names),
      );

    return rows.map((row) => this.toRecord(row));
  }

  async findById(query: FindActaEntregaByIdQuery): Promise<ActaEntregaRecord | null> {
    const [row] = await this.baseSelect(this.database.db)
      .where(this.buildScopedWhere(query.scope, [eq(actasEntrega.id, query.id)]))
      .limit(1);

    return row === undefined ? null : this.toRecord(row);
  }

  async findTenantPdfProfiles(tenantIds: string[]): Promise<ActaEntregaTenantPdfProfileRecord[]> {
    if (tenantIds.length === 0) {
      return [];
    }

    return await this.database.db
      .select({
        id: tenants.id,
        name: tenants.name,
        city: tenants.city,
        department: tenants.department,
      })
      .from(tenants)
      .where(inArray(tenants.id, tenantIds));
  }

  async createExportAudit(command: CreateActaEntregaExportAuditCommand): Promise<void> {
    await this.database.db.insert(auditLogs).values({
      actorUserId: command.actorUserId,
      action: "actas_entrega.exported",
      targetTenantId: command.targetTenantId,
      summary: `Actas de entrega exportadas: ${command.exportedCount}`,
      metadata: {
        deliveryMonth: command.deliveryMonth,
        search: command.search,
        exportedCount: command.exportedCount,
        tenantIds: command.tenantIds,
      },
    });
  }

  async findTenantOptions(): Promise<ActaEntregaTenantOptionRecord[]> {
    return await this.database.db
      .select({ id: tenants.id, name: tenants.name })
      .from(tenants)
      .where(eq(tenants.isActive, true))
      .orderBy(asc(tenants.name));
  }

  async findActiveCategorias(tenantId: string): Promise<ActaEntregaCategoriaRecord[]> {
    return await this.database.db
      .select({
        id: actaEntregaCategorias.id,
        tenantId: actaEntregaCategorias.tenantId,
        name: actaEntregaCategorias.name,
        isActive: actaEntregaCategorias.isActive,
      })
      .from(actaEntregaCategorias)
      .where(
        and(eq(actaEntregaCategorias.tenantId, tenantId), eq(actaEntregaCategorias.isActive, true)),
      )
      .orderBy(asc(actaEntregaCategorias.name));
  }

  async findCategoriaById(
    tenantId: string,
    categoriaId: string,
  ): Promise<ActaEntregaCategoriaRecord | null> {
    const [row] = await this.database.db
      .select({
        id: actaEntregaCategorias.id,
        tenantId: actaEntregaCategorias.tenantId,
        name: actaEntregaCategorias.name,
        isActive: actaEntregaCategorias.isActive,
      })
      .from(actaEntregaCategorias)
      .where(
        and(
          eq(actaEntregaCategorias.tenantId, tenantId),
          eq(actaEntregaCategorias.id, categoriaId),
        ),
      )
      .limit(1);

    return row ?? null;
  }

  async searchAdultosMayoresOptions(
    query: SearchActaEntregaAdultosOptionsQuery,
  ): Promise<ActaEntregaAdultoOptionRecord[]> {
    const conditions: SQL[] = [
      eq(adultosMayores.tenantId, query.tenantId),
      isNull(adultosMayores.deletedAt),
      or(isNull(adultosMayores.deathDate), gte(adultosMayores.deathDate, query.deliveryDate))!,
      adultoMayorActiveInProgramOn(adultosMayores.id, query.deliveryDate),
    ];

    if (query.search !== null) {
      const searchPattern = `%${escapeLikePattern(query.search)}%`;

      conditions.push(
        or(
          ilike(adultosMayores.documentNumber, searchPattern),
          ilike(adultosMayores.names, searchPattern),
          ilike(adultosMayores.surnames, searchPattern),
        )!,
      );
    }

    const rows = await this.database.db
      .select({
        id: adultosMayores.id,
        tenantId: adultosMayores.tenantId,
        tenantName: tenants.name,
        documentNumber: adultosMayores.documentNumber,
        names: adultosMayores.names,
        surnames: adultosMayores.surnames,
        status: adultosMayores.status,
        deathDate: adultosMayores.deathDate,
      })
      .from(adultosMayores)
      .innerJoin(tenants, eq(tenants.id, adultosMayores.tenantId))
      .where(and(...conditions))
      .orderBy(asc(adultosMayores.surnames), asc(adultosMayores.names))
      .limit(query.limit === "all" ? 1_000 : 12);

    return rows.map((row) => this.toAdultoOption(row));
  }

  async findAdultosMayoresByIds(
    tenantId: string,
    adultoMayorIds: string[],
  ): Promise<ActaEntregaAdultoOptionRecord[]> {
    if (adultoMayorIds.length === 0) {
      return [];
    }

    const rows = await this.database.db
      .select({
        id: adultosMayores.id,
        tenantId: adultosMayores.tenantId,
        tenantName: tenants.name,
        documentNumber: adultosMayores.documentNumber,
        names: adultosMayores.names,
        surnames: adultosMayores.surnames,
        status: adultosMayores.status,
        deathDate: adultosMayores.deathDate,
        programPeriods: selectAdultoMayorProgramPeriods(adultosMayores.id),
      })
      .from(adultosMayores)
      .innerJoin(tenants, eq(tenants.id, adultosMayores.tenantId))
      .where(
        and(
          eq(adultosMayores.tenantId, tenantId),
          inArray(adultosMayores.id, adultoMayorIds),
          isNull(adultosMayores.deletedAt),
        ),
      )
      .orderBy(asc(adultosMayores.surnames), asc(adultosMayores.names));

    return rows.map((row) => this.toAdultoOption(row));
  }

  async findAdultoMayorById(
    query: FindActaEntregaAdultoMayorByIdQuery,
  ): Promise<ActaEntregaAdultoOptionRecord | null> {
    const conditions: SQL[] = [
      eq(adultosMayores.id, query.adultoMayorId),
      isNull(adultosMayores.deletedAt),
    ];

    if (query.scope.type === "tenant") {
      conditions.push(eq(adultosMayores.tenantId, query.scope.tenantId));
    }

    const [row] = await this.database.db
      .select({
        id: adultosMayores.id,
        tenantId: adultosMayores.tenantId,
        tenantName: tenants.name,
        documentNumber: adultosMayores.documentNumber,
        names: adultosMayores.names,
        surnames: adultosMayores.surnames,
        status: adultosMayores.status,
        deathDate: adultosMayores.deathDate,
        programPeriods: selectAdultoMayorProgramPeriods(adultosMayores.id),
      })
      .from(adultosMayores)
      .innerJoin(tenants, eq(tenants.id, adultosMayores.tenantId))
      .where(and(...conditions))
      .limit(1);

    return row === undefined ? null : this.toAdultoOption(row);
  }

  async createMany(command: CreateActaEntregaBatchCommand): Promise<number> {
    return await this.database.db.transaction(async (tx) => {
      const now = new Date();
      const recordsToCreate = command.adultoMayorIds.map((adultoMayorId) => ({
        tenantId: command.tenantId,
        adultoMayorId,
        categoriaId: command.categoriaId,
        deliveryDate: command.deliveryDate,
        description: command.description,
        createdByUserId: command.actorUserId,
        updatedByUserId: command.actorUserId,
        createdAt: now,
        updatedAt: now,
      }));
      let createdCount = 0;

      for (
        let startIndex = 0;
        startIndex < recordsToCreate.length;
        startIndex += CREATE_MANY_INSERT_BATCH_SIZE
      ) {
        const createdRows = await tx
          .insert(actasEntrega)
          .values(recordsToCreate.slice(startIndex, startIndex + CREATE_MANY_INSERT_BATCH_SIZE))
          .returning({ id: actasEntrega.id });

        createdCount += createdRows.length;
      }

      await tx.insert(auditLogs).values({
        actorUserId: command.actorUserId,
        action: "actas_entrega.created",
        targetTenantId: command.tenantId,
        summary: `Actas de entrega creadas: ${createdCount}`,
        metadata: {
          categoriaId: command.categoriaId,
          deliveryDate: command.deliveryDate,
          description: command.description,
          adultoMayorCount: new Set(command.adultoMayorIds).size,
          createdCount,
        },
      });

      return createdCount;
    });
  }

  async update(command: UpdateActaEntregaCommand): Promise<ActaEntregaRecord> {
    return await this.database.db.transaction(async (tx) => {
      const [beforeRow] = await this.baseSelect(tx).where(eq(actasEntrega.id, command.id)).limit(1);

      if (beforeRow === undefined) {
        throw new Error("No fue posible consultar el acta de entrega a actualizar.");
      }

      await tx
        .update(actasEntrega)
        .set({
          categoriaId: command.categoriaId,
          deliveryDate: command.deliveryDate,
          description: command.description,
          updatedByUserId: command.actorUserId,
          updatedAt: new Date(),
        })
        .where(eq(actasEntrega.id, command.id));

      const [afterRow] = await this.baseSelect(tx).where(eq(actasEntrega.id, command.id)).limit(1);

      if (afterRow === undefined) {
        throw new Error("No fue posible consultar el acta de entrega actualizada.");
      }

      await tx.insert(auditLogs).values({
        actorUserId: command.actorUserId,
        action: "actas_entrega.updated",
        targetTenantId: afterRow.tenantId,
        summary: `Acta de entrega actualizada: ${afterRow.names} ${afterRow.surnames}`,
        metadata: {
          before: {
            categoriaId: beforeRow.categoriaId,
            categoriaName: beforeRow.categoriaName,
            deliveryDate: beforeRow.deliveryDate,
            description: beforeRow.description,
          },
          after: {
            categoriaId: afterRow.categoriaId,
            categoriaName: afterRow.categoriaName,
            deliveryDate: afterRow.deliveryDate,
            description: afterRow.description,
          },
        },
      });

      return this.toRecord(afterRow);
    });
  }

  async delete(command: DeleteActaEntregaCommand): Promise<ActaEntregaRecord | null> {
    return await this.database.db.transaction(async (tx) => {
      const [row] = await this.baseSelect(tx)
        .where(this.buildScopedWhere(command.scope, [eq(actasEntrega.id, command.id)]))
        .limit(1);

      if (row === undefined) {
        return null;
      }

      const deletedRecord = this.toRecord(row);

      await tx.insert(auditLogs).values({
        actorUserId: command.actorUserId,
        action: "actas_entrega.deleted",
        targetTenantId: deletedRecord.tenantId,
        summary: `Acta de entrega eliminada: ${deletedRecord.fullName} (${deletedRecord.deliveryDate})`,
        metadata: { record: this.toAuditRecordSnapshot(deletedRecord) },
      });

      await tx.delete(actasEntrega).where(eq(actasEntrega.id, command.id));

      return deletedRecord;
    });
  }

  async deleteMany(command: DeleteActasEntregaCommand): Promise<ActaEntregaRecord[] | null> {
    const ids = [...new Set(command.ids)];

    return await this.database.db.transaction(async (tx) => {
      const rows = await this.baseSelect(tx).where(
        this.buildScopedWhere(command.scope, [inArray(actasEntrega.id, ids)]),
      );

      if (rows.length !== ids.length) {
        return null;
      }

      const deletedRecords = rows.map((row) => this.toRecord(row));

      await tx.insert(auditLogs).values(
        deletedRecords.map((record) => ({
          actorUserId: command.actorUserId,
          action: "actas_entrega.deleted",
          targetTenantId: record.tenantId,
          summary: `Acta de entrega eliminada: ${record.fullName} (${record.deliveryDate})`,
          metadata: { record: this.toAuditRecordSnapshot(record) },
        })),
      );

      await tx.delete(actasEntrega).where(inArray(actasEntrega.id, ids));

      return deletedRecords;
    });
  }

  private baseSelect(executor: DatabaseService["db"]) {
    return executor
      .select({
        id: actasEntrega.id,
        tenantId: actasEntrega.tenantId,
        tenantName: tenants.name,
        adultoMayorId: actasEntrega.adultoMayorId,
        documentNumber: adultosMayores.documentNumber,
        names: adultosMayores.names,
        surnames: adultosMayores.surnames,
        categoriaId: actasEntrega.categoriaId,
        categoriaName: actaEntregaCategorias.name,
        deliveryDate: actasEntrega.deliveryDate,
        description: actasEntrega.description,
        createdAt: actasEntrega.createdAt,
        updatedAt: actasEntrega.updatedAt,
      })
      .from(actasEntrega)
      .innerJoin(adultosMayores, eq(adultosMayores.id, actasEntrega.adultoMayorId))
      .innerJoin(tenants, eq(tenants.id, actasEntrega.tenantId))
      .innerJoin(actaEntregaCategorias, eq(actaEntregaCategorias.id, actasEntrega.categoriaId));
  }

  private buildWhere(query: FindActasEntregaQuery): SQL | undefined {
    const conditions: SQL[] = [isNull(adultosMayores.deletedAt)];

    if (query.scope.type === "tenant") {
      conditions.push(eq(actasEntrega.tenantId, query.scope.tenantId));
    } else if (query.tenantId !== null) {
      conditions.push(eq(actasEntrega.tenantId, query.tenantId));
    }

    if (query.deliveryMonth !== null) {
      const monthRange = resolveMonthRange(query.deliveryMonth);

      conditions.push(
        gte(actasEntrega.deliveryDate, monthRange.startDate),
        lt(actasEntrega.deliveryDate, monthRange.endDateExclusive),
      );
    }

    if (query.search !== null) {
      const searchPattern = `%${escapeLikePattern(query.search)}%`;

      conditions.push(
        or(
          ilike(adultosMayores.documentNumber, searchPattern),
          ilike(adultosMayores.names, searchPattern),
          ilike(adultosMayores.surnames, searchPattern),
          ilike(tenants.name, searchPattern),
          ilike(actaEntregaCategorias.name, searchPattern),
          ilike(actasEntrega.description, searchPattern),
        )!,
      );
    }

    return and(...conditions);
  }

  private buildScopedWhere(scope: ActaEntregaScope, extra: SQL[]) {
    const conditions = [...extra, isNull(adultosMayores.deletedAt)];

    if (scope.type === "tenant") {
      conditions.push(eq(actasEntrega.tenantId, scope.tenantId));
    }

    return and(...conditions);
  }

  private toAdultoOption(row: ActaEntregaAdultoOptionRow): ActaEntregaAdultoOptionRecord {
    return {
      id: row.id,
      tenantId: row.tenantId,
      tenantName: row.tenantName,
      documentNumber: row.documentNumber,
      fullName: `${row.names} ${row.surnames}`.trim(),
      ...(row.status === undefined ? {} : { status: row.status }),
      ...(row.deathDate === undefined ? {} : { deathDate: row.deathDate }),
      ...(row.programPeriods === undefined ? {} : { programPeriods: row.programPeriods }),
    };
  }

  private toRecord(row: ActaEntregaRow): ActaEntregaRecord {
    return {
      id: row.id,
      tenantId: row.tenantId,
      tenantName: row.tenantName,
      adultoMayorId: row.adultoMayorId,
      documentNumber: row.documentNumber,
      fullName: `${row.names} ${row.surnames}`.trim(),
      categoriaId: row.categoriaId,
      categoriaName: row.categoriaName,
      deliveryDate: row.deliveryDate,
      description: row.description,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toAuditRecordSnapshot(record: ActaEntregaRecord) {
    return {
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
    };
  }
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function resolveMonthRange(deliveryMonth: string): {
  startDate: string;
  endDateExclusive: string;
} {
  const [yearValue, monthValue] = deliveryMonth.split("-");

  if (yearValue === undefined || monthValue === undefined) {
    throw new Error("deliveryMonth invalido.");
  }

  const year = Number.parseInt(yearValue, 10);
  const month = Number.parseInt(monthValue, 10);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  return {
    startDate: `${yearValue}-${monthValue}-01`,
    endDateExclusive: `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}-01`,
  };
}
