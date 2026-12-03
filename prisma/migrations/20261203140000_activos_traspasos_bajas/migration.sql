-- prisma/migrations/20261203140000_activos_traspasos_bajas/migration.sql
-- Traspasos entre almacenes de activos y bajas aprobadas por Administración (AGENTS.md §2.12).
-- CreateEnum
CREATE TYPE "activos"."AssetTransferStatus" AS ENUM ('EN_TRANSITO', 'RECIBIDO');

-- CreateEnum
CREATE TYPE "activos"."AssetDisposalStatus" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA');

-- CreateTable
CREATE TABLE "activos"."traspaso" (
    "id" UUID NOT NULL,
    "numero" SERIAL NOT NULL,
    "estado" "activos"."AssetTransferStatus" NOT NULL DEFAULT 'EN_TRANSITO',
    "almacen_origen_id" UUID NOT NULL,
    "almacen_destino_id" UUID NOT NULL,
    "notas" TEXT,
    "enviado_por_id" TEXT NOT NULL,
    "enviado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recibido_por_id" TEXT,
    "recibido_en" TIMESTAMPTZ,

    CONSTRAINT "traspaso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."traspaso_linea" (
    "id" UUID NOT NULL,
    "traspaso_id" UUID NOT NULL,
    "activo_id" UUID,
    "componente_id" UUID,

    CONSTRAINT "traspaso_linea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."solicitud_baja" (
    "id" UUID NOT NULL,
    "numero" SERIAL NOT NULL,
    "estado" "activos"."AssetDisposalStatus" NOT NULL DEFAULT 'PENDIENTE',
    "activo_id" UUID NOT NULL,
    "motivo" TEXT NOT NULL,
    "solicitado_por_id" TEXT NOT NULL,
    "solicitado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidido_por_id" TEXT,
    "decidido_en" TIMESTAMPTZ,
    "comentario_decision" TEXT,

    CONSTRAINT "solicitud_baja_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "traspaso_numero_key" ON "activos"."traspaso"("numero");

-- CreateIndex
CREATE INDEX "traspaso_estado_idx" ON "activos"."traspaso"("estado");

-- CreateIndex
CREATE INDEX "traspaso_linea_traspaso_id_idx" ON "activos"."traspaso_linea"("traspaso_id");

-- CreateIndex
CREATE UNIQUE INDEX "solicitud_baja_numero_key" ON "activos"."solicitud_baja"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "solicitud_baja_pendiente_unica" ON "activos"."solicitud_baja"("activo_id") WHERE (estado = 'PENDIENTE');

-- AddForeignKey
ALTER TABLE "activos"."traspaso" ADD CONSTRAINT "traspaso_almacen_origen_id_fkey" FOREIGN KEY ("almacen_origen_id") REFERENCES "activos"."almacen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."traspaso" ADD CONSTRAINT "traspaso_almacen_destino_id_fkey" FOREIGN KEY ("almacen_destino_id") REFERENCES "activos"."almacen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."traspaso" ADD CONSTRAINT "traspaso_enviado_por_id_fkey" FOREIGN KEY ("enviado_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."traspaso" ADD CONSTRAINT "traspaso_recibido_por_id_fkey" FOREIGN KEY ("recibido_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."traspaso_linea" ADD CONSTRAINT "traspaso_linea_traspaso_id_fkey" FOREIGN KEY ("traspaso_id") REFERENCES "activos"."traspaso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."traspaso_linea" ADD CONSTRAINT "traspaso_linea_activo_id_fkey" FOREIGN KEY ("activo_id") REFERENCES "activos"."activo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."traspaso_linea" ADD CONSTRAINT "traspaso_linea_componente_id_fkey" FOREIGN KEY ("componente_id") REFERENCES "activos"."componente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."solicitud_baja" ADD CONSTRAINT "solicitud_baja_activo_id_fkey" FOREIGN KEY ("activo_id") REFERENCES "activos"."activo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."solicitud_baja" ADD CONSTRAINT "solicitud_baja_solicitado_por_id_fkey" FOREIGN KEY ("solicitado_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."solicitud_baja" ADD CONSTRAINT "solicitud_baja_decidido_por_id_fkey" FOREIGN KEY ("decidido_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE SET NULL ON UPDATE CASCADE;


-- prisma/sql/assets.sql: traspasos y bajas
ALTER TABLE activos.traspaso
  ADD CONSTRAINT traspaso_almacenes_distintos_ck CHECK (almacen_origen_id <> almacen_destino_id),
  ADD CONSTRAINT traspaso_recibido_ck CHECK ((estado = 'RECIBIDO') = (recibido_en IS NOT NULL AND recibido_por_id IS NOT NULL));
ALTER TABLE activos.traspaso_linea
  ADD CONSTRAINT traspaso_linea_objeto_ck CHECK (num_nonnulls(activo_id, componente_id) = 1);
ALTER TABLE activos.solicitud_baja
  ADD CONSTRAINT solicitud_baja_decision_ck CHECK ((estado = 'PENDIENTE') = (decidido_en IS NULL));
