-- prisma/migrations/20261203160000_activos_sin_numerador/migration.sql
-- Borra el numerador por ciudad de las etiquetas, sin uso desde DIMA-nnnnn (decisión 2026-12-03; AGENTS.md §4).
-- DropForeignKey
ALTER TABLE "activos"."numerador" DROP CONSTRAINT "numerador_ciudad_id_fkey";

-- DropTable
DROP TABLE "activos"."numerador";

