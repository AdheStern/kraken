-- prisma/migrations/20261205140000_activos_cambio_etiqueta/migration.sql
-- Cambio de etiqueta de un activo con su antes y después en el libro (AGENTS.md §2.12, decisión 2026-12-04).
-- AlterEnum
ALTER TYPE "activos"."AssetMovementKind" ADD VALUE 'CAMBIO_ETIQUETA';

-- AlterEnum
ALTER TYPE "activos"."AssetOperationKind" ADD VALUE 'ETIQUETA';

-- AlterTable
ALTER TABLE "activos"."movimiento" ADD COLUMN     "etiqueta_antes" TEXT,
ADD COLUMN     "etiqueta_despues" TEXT;


ALTER TABLE activos.movimiento
  ADD CONSTRAINT movimiento_etiqueta_ck CHECK ((etiqueta_antes IS NULL) = (etiqueta_despues IS NULL));
