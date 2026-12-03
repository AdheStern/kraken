-- prisma/migrations/20261203130000_activos_solicitudes/migration.sql
-- Solicitudes de equipos con aprobación del gerente y atención de TI (AGENTS.md §2.12).
-- CreateEnum
CREATE TYPE "activos"."AssetRequestKind" AS ENUM ('NUEVO', 'REEMPLAZO', 'DEVOLUCION');

-- CreateEnum
CREATE TYPE "activos"."AssetRequestStatus" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA', 'RETIRADA', 'ATENDIDA');

-- CreateTable
CREATE TABLE "activos"."solicitud" (
    "id" UUID NOT NULL,
    "numero" SERIAL NOT NULL,
    "tipo" "activos"."AssetRequestKind" NOT NULL,
    "estado" "activos"."AssetRequestStatus" NOT NULL DEFAULT 'PENDIENTE',
    "solicitante_id" TEXT NOT NULL,
    "beneficiario_id" TEXT NOT NULL,
    "categoria_id" UUID,
    "activo_id" UUID,
    "motivo" TEXT NOT NULL,
    "decidido_por_id" TEXT,
    "decidido_en" TIMESTAMPTZ,
    "comentario_decision" TEXT,
    "operacion_id" UUID,
    "atendida_en" TIMESTAMPTZ,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "solicitud_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "solicitud_numero_key" ON "activos"."solicitud"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "solicitud_operacion_id_key" ON "activos"."solicitud"("operacion_id");

-- CreateIndex
CREATE INDEX "solicitud_estado_idx" ON "activos"."solicitud"("estado");

-- CreateIndex
CREATE INDEX "solicitud_beneficiario_id_idx" ON "activos"."solicitud"("beneficiario_id");

-- AddForeignKey
ALTER TABLE "activos"."solicitud" ADD CONSTRAINT "solicitud_solicitante_id_fkey" FOREIGN KEY ("solicitante_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."solicitud" ADD CONSTRAINT "solicitud_beneficiario_id_fkey" FOREIGN KEY ("beneficiario_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."solicitud" ADD CONSTRAINT "solicitud_decidido_por_id_fkey" FOREIGN KEY ("decidido_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."solicitud" ADD CONSTRAINT "solicitud_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "activos"."categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."solicitud" ADD CONSTRAINT "solicitud_activo_id_fkey" FOREIGN KEY ("activo_id") REFERENCES "activos"."activo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."solicitud" ADD CONSTRAINT "solicitud_operacion_id_fkey" FOREIGN KEY ("operacion_id") REFERENCES "activos"."operacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- prisma/sql/assets.sql: solicitudes
ALTER TABLE activos.solicitud
  ADD CONSTRAINT solicitud_decision_ck CHECK ((decidido_por_id IS NULL) = (decidido_en IS NULL)),
  ADD CONSTRAINT solicitud_atendida_ck CHECK ((estado = 'ATENDIDA') = (operacion_id IS NOT NULL)),
  ADD CONSTRAINT solicitud_equipo_ck CHECK (tipo = 'NUEVO' OR activo_id IS NOT NULL);
