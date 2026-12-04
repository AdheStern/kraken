-- prisma/migrations/20261205120000_activos_hardware_reportado/migration.sql
-- Hardware que reporta Intune de cada equipo (AGENTS.md §2.12): totales de RAM y almacenamiento, fabricante y modelo.
-- AlterTable
ALTER TABLE "activos"."activo" ADD COLUMN     "almacenamiento_reportado_gb" INTEGER,
ADD COLUMN     "fabricante_reportado" TEXT,
ADD COLUMN     "memoria_reportada_mb" INTEGER,
ADD COLUMN     "modelo_reportado" TEXT;

