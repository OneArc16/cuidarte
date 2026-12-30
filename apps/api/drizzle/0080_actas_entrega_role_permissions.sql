-- Actas de entrega queda solo para superadministradores, administradores y directores.
DELETE FROM "user_permissions"
USING "users"
WHERE "user_permissions"."user_id" = "users"."id"
  AND "user_permissions"."permission" LIKE 'actas\_entrega.%'
  AND "users"."role" NOT IN ('super_admin', 'admin', 'director');
--> statement-breakpoint
INSERT INTO "user_permissions" ("user_id", "permission")
SELECT "users"."id", "defaults"."permission"
FROM "users"
CROSS JOIN (VALUES ('actas_entrega.view'), ('actas_entrega.create'), ('actas_entrega.edit'), ('actas_entrega.delete'), ('actas_entrega.export')) AS "defaults"("permission")
WHERE "users"."role" IN ('super_admin', 'admin', 'director')
ON CONFLICT ("user_id", "permission") DO NOTHING;
