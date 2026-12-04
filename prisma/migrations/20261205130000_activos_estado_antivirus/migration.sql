-- prisma/migrations/20261205130000_activos_estado_antivirus/migration.sql
-- Último estado de Microsoft Defender Antivirus que reporta Intune de cada equipo (AGENTS.md §2.12).
-- AlterTable
ALTER TABLE "activos"."activo" ADD COLUMN     "estado_antivirus" JSONB;

