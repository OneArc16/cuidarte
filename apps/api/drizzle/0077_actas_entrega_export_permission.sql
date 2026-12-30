-- Copia los permisos de exportacion de alimentacion al nuevo permiso de exportacion de actas de entrega.
INSERT INTO "user_permissions" ("user_id", "permission")
SELECT "user_id", 'actas_entrega.export'
FROM "user_permissions"
WHERE "permission" = 'alimentacion.export'
ON CONFLICT ("user_id", "permission") DO NOTHING;
