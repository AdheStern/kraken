-- prisma/migrations/20261204120000_activos_condicion/migration.sql
-- Condición física de activos y piezas, aparte de su ubicación (AGENTS.md §2.12, decisión 2026-12-04).
-- CreateEnum
CREATE TYPE "activos"."condicion" AS ENUM ('BUENO', 'DANO_LEVE', 'DANO_MODERADO', 'DANO_GRAVE', 'INOPERATIVO');

-- AlterEnum
ALTER TYPE "activos"."AssetMovementKind" ADD VALUE 'CAMBIO_CONDICION';

-- AlterEnum
ALTER TYPE "activos"."AssetOperationKind" ADD VALUE 'CONDICION';

-- AlterTable
ALTER TABLE "activos"."activo" ADD COLUMN     "condicion" "activos"."condicion" NOT NULL DEFAULT 'BUENO';

-- AlterTable
ALTER TABLE "activos"."componente" ADD COLUMN     "condicion" "activos"."condicion" NOT NULL DEFAULT 'BUENO';

-- AlterTable
ALTER TABLE "activos"."movimiento" ADD COLUMN     "condicion_antes" "activos"."condicion",
ADD COLUMN     "condicion_despues" "activos"."condicion";


-- REGLA: un cambio de condición guarda el antes y el después juntos (AGENTS.md §2.12).
ALTER TABLE activos.movimiento
  ADD CONSTRAINT movimiento_condicion_ck CHECK ((condicion_antes IS NULL) = (condicion_despues IS NULL));
