-- CreateEnum
CREATE TYPE "tickets"."ConformityStatus" AS ENUM ('PENDIENTE', 'CONFORME', 'NO_CONFORME', 'SIN_RESPUESTA');

-- AlterTable
ALTER TABLE "tickets"."ticket" ADD COLUMN     "conformidad" "tickets"."ConformityStatus";

-- CreateIndex
CREATE INDEX "ticket_estado_conformidad_idx" ON "tickets"."ticket"("estado", "conformidad");

-- POR QUÉ: los tickets que hoy esperan la conformidad entran al ciclo (§2.11, decisión 2026-12-09): solo los
-- resueltos, no históricos, de una empresa con una cuenta CLIENTE activa; CONFORME si su último paso a RESUELTO
-- ya tiene respuesta (un «no conforme» lo habría devuelto a EN_PROGRESO).
UPDATE "tickets"."ticket" t
SET "conformidad" = CASE
  WHEN EXISTS (
    SELECT 1 FROM "tickets"."conformidad" c
    WHERE c."evento_estado_id" = (
      SELECT e."id" FROM "tickets"."evento_estado" e
      WHERE e."ticket_id" = t."id" AND e."a" = 'RESUELTO'
      ORDER BY e."ocurrido_en" DESC LIMIT 1
    )
  ) THEN 'CONFORME'::"tickets"."ConformityStatus"
  ELSE 'PENDIENTE'::"tickets"."ConformityStatus"
END
WHERE t."estado" = 'RESUELTO'
  AND NOT t."es_historico"
  AND EXISTS (
    SELECT 1 FROM "core"."usuario_perfil" p
    JOIN "core"."usuario_rol" ur ON ur."usuario_id" = p."usuario_id"
    JOIN "core"."rol" r ON r."id" = ur."rol_id"
    WHERE p."cliente_id" = t."cliente_id" AND p."activo" AND r."codigo" = 'CLIENTE'
  );
