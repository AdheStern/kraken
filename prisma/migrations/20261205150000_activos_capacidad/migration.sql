-- prisma/migrations/20261205150000_activos_capacidad/migration.sql
-- Capacidad en GB de un activo (memoria USB, disco externo) y qué tipos la llevan (AGENTS.md §2.12).
-- AlterTable
ALTER TABLE "activos"."activo" ADD COLUMN     "capacidad_gb" INTEGER;

-- AlterTable
ALTER TABLE "activos"."categoria" ADD COLUMN     "lleva_capacidad" BOOLEAN NOT NULL DEFAULT false;


UPDATE activos.categoria SET lleva_capacidad = true WHERE nombre IN ('Disco externo', 'Memoria USB');

ALTER TABLE activos.activo ADD CONSTRAINT activo_capacidad_ck CHECK (capacidad_gb IS NULL OR capacidad_gb > 0);
