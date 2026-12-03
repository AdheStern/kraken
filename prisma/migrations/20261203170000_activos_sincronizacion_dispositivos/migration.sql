-- prisma/migrations/20261203170000_activos_sincronizacion_dispositivos/migration.sql
-- Sincronización de la ficha de TI con Intune y Entra (AGENTS.md §2.12): fuente e ids en el activo, dispositivos
-- sin enlazar y pasadas. El actor de una operación queda opcional (null = la sincronización).
-- CreateEnum
CREATE TYPE "activos"."fuente_ficha" AS ENUM ('MANUAL', 'INTUNE', 'ENTRA');

-- CreateEnum
CREATE TYPE "activos"."fuente_dispositivo" AS ENUM ('INTUNE', 'ENTRA');

-- CreateEnum
CREATE TYPE "activos"."motivo_sin_enlazar" AS ENUM ('SIN_COINCIDENCIA', 'VARIAS_COINCIDENCIAS');

-- DropForeignKey
ALTER TABLE "activos"."operacion" DROP CONSTRAINT "operacion_actor_id_fkey";

-- AlterTable
ALTER TABLE "activos"."activo" ADD COLUMN     "cumple_politicas" BOOLEAN,
ADD COLUMN     "entra_device_id" TEXT,
ADD COLUMN     "ficha_leida_en" TIMESTAMPTZ,
ADD COLUMN     "fuente_ficha" "activos"."fuente_ficha" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "intune_id" TEXT,
ADD COLUMN     "ultima_conexion_en" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "activos"."operacion" ALTER COLUMN "actor_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "activos"."dispositivo_sin_enlazar" (
    "id" UUID NOT NULL,
    "fuente" "activos"."fuente_dispositivo" NOT NULL,
    "id_externo" TEXT NOT NULL,
    "nombre_equipo" TEXT,
    "serial" TEXT,
    "sistema_operativo" TEXT,
    "so_version" TEXT,
    "usuario_principal" TEXT,
    "ultima_conexion_en" TIMESTAMPTZ,
    "motivo" "activos"."motivo_sin_enlazar" NOT NULL,
    "visto_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dispositivo_sin_enlazar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."sincronizacion" (
    "id" UUID NOT NULL,
    "iniciada_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "terminada_en" TIMESTAMPTZ,
    "enlazados" INTEGER NOT NULL DEFAULT 0,
    "actualizados" INTEGER NOT NULL DEFAULT 0,
    "sin_enlazar" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "sincronizacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dispositivo_sin_enlazar_fuente_id_externo_key" ON "activos"."dispositivo_sin_enlazar"("fuente", "id_externo");

-- CreateIndex
CREATE UNIQUE INDEX "activo_intune_id_key" ON "activos"."activo"("intune_id");

-- CreateIndex
CREATE UNIQUE INDEX "activo_entra_device_id_key" ON "activos"."activo"("entra_device_id");

-- AddForeignKey
ALTER TABLE "activos"."operacion" ADD CONSTRAINT "operacion_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

