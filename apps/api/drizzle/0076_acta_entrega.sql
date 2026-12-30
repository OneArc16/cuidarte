CREATE TABLE "acta_entrega_categorias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"normalized_name" varchar(120) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deactivated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "actas_entrega" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"adulto_mayor_id" uuid NOT NULL,
	"categoria_id" uuid NOT NULL,
	"delivery_date" date NOT NULL,
	"description" text NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"updated_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "acta_entrega_categorias" ADD CONSTRAINT "acta_entrega_categorias_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acta_entrega_categorias" ADD CONSTRAINT "acta_entrega_categorias_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actas_entrega" ADD CONSTRAINT "actas_entrega_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actas_entrega" ADD CONSTRAINT "actas_entrega_adulto_mayor_id_adultos_mayores_id_fk" FOREIGN KEY ("adulto_mayor_id") REFERENCES "public"."adultos_mayores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actas_entrega" ADD CONSTRAINT "actas_entrega_categoria_id_acta_entrega_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."acta_entrega_categorias"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actas_entrega" ADD CONSTRAINT "actas_entrega_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actas_entrega" ADD CONSTRAINT "actas_entrega_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "acta_entrega_categorias_tenant_normalized_name_unique" ON "acta_entrega_categorias" USING btree ("tenant_id","normalized_name");--> statement-breakpoint
CREATE INDEX "acta_entrega_categorias_tenant_active_idx" ON "acta_entrega_categorias" USING btree ("tenant_id","is_active");--> statement-breakpoint
CREATE INDEX "actas_entrega_tenant_date_idx" ON "actas_entrega" USING btree ("tenant_id","delivery_date");--> statement-breakpoint
CREATE INDEX "actas_entrega_adulto_mayor_idx" ON "actas_entrega" USING btree ("adulto_mayor_id");--> statement-breakpoint
CREATE INDEX "actas_entrega_categoria_idx" ON "actas_entrega" USING btree ("categoria_id");--> statement-breakpoint
CREATE INDEX "actas_entrega_created_by_user_idx" ON "actas_entrega" USING btree ("created_by_user_id");--> statement-breakpoint
CREATE INDEX "actas_entrega_updated_by_user_idx" ON "actas_entrega" USING btree ("updated_by_user_id");--> statement-breakpoint
-- Acta de entrega inherits the same per-user grants as Registro de alimentación.
INSERT INTO "user_permissions" ("user_id", "permission")
SELECT "user_id", replace("permission", 'alimentacion.', 'actas_entrega.')
FROM "user_permissions"
WHERE "permission" IN ('alimentacion.view', 'alimentacion.create', 'alimentacion.edit', 'alimentacion.delete')
ON CONFLICT ("user_id", "permission") DO NOTHING;
--> statement-breakpoint
-- Default acta categories for every existing centro.
INSERT INTO "acta_entrega_categorias" ("tenant_id", "name", "normalized_name")
SELECT "tenants"."id", "defaults"."name", "defaults"."normalized_name"
FROM "tenants"
CROSS JOIN (VALUES ('Dotación', 'dotacion'), ('Salida de campo', 'salida de campo')) AS "defaults"("name", "normalized_name")
ON CONFLICT ("tenant_id", "normalized_name") DO NOTHING;
