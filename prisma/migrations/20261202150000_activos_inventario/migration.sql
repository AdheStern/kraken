-- prisma/migrations/20261202150000_activos_inventario/migration.sql
-- Esquema activos: almacenes, catálogo con ranuras, activos, componentes, existencias por cantidad y libro de
-- movimientos; rol TI_ACTIVOS (AGENTS.md §2.12, decisión 2026-12-02).
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "activos";

-- CreateEnum
CREATE TYPE "activos"."AssetWarehouseKind" AS ENUM ('GENERAL', 'TRANSITO', 'REPARACION');

-- CreateEnum
CREATE TYPE "activos"."AssetTracking" AS ENUM ('UNIDAD', 'CANTIDAD');

-- CreateEnum
CREATE TYPE "activos"."AssetStatus" AS ENUM ('EN_ALMACEN', 'ASIGNADO', 'EN_TRANSITO', 'EN_REPARACION', 'BAJA');

-- CreateEnum
CREATE TYPE "activos"."ComponentStatus" AS ENUM ('INSTALADO', 'SUELTO', 'EN_TRANSITO', 'BAJA');

-- CreateEnum
CREATE TYPE "activos"."AssetOperationKind" AS ENUM ('ALTA', 'ASIGNACION', 'DEVOLUCION', 'TRASPASO', 'TALLER', 'FICHA', 'REPARACION', 'BAJA');

-- CreateEnum
CREATE TYPE "activos"."AssetMovementKind" AS ENUM ('ALTA', 'ASIGNACION', 'DEVOLUCION', 'TRASPASO_ENVIO', 'TRASPASO_RECEPCION', 'INSTALACION', 'RETIRO', 'CAMBIO_FICHA', 'REPARACION', 'BAJA');

-- AlterEnum
ALTER TYPE "core"."RoleCode" ADD VALUE 'TI_ACTIVOS';

-- CreateTable
CREATE TABLE "activos"."almacen" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "ciudad_id" UUID,
    "tipo" "activos"."AssetWarehouseKind" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "almacen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."numerador" (
    "ciudad_id" UUID NOT NULL,
    "ultimo_numero" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "numerador_pkey" PRIMARY KEY ("ciudad_id")
);

-- CreateTable
CREATE TABLE "activos"."categoria" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "seguimiento" "activos"."AssetTracking" NOT NULL DEFAULT 'UNIDAD',
    "lleva_ficha_ti" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."tipo_componente" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "lleva_capacidad" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "tipo_componente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."categoria_ranura" (
    "categoria_id" UUID NOT NULL,
    "tipo_componente_id" UUID NOT NULL,
    "maximo" INTEGER NOT NULL,

    CONSTRAINT "categoria_ranura_pkey" PRIMARY KEY ("categoria_id","tipo_componente_id")
);

-- CreateTable
CREATE TABLE "activos"."activo" (
    "id" UUID NOT NULL,
    "etiqueta" TEXT NOT NULL,
    "categoria_id" UUID NOT NULL,
    "marca" TEXT,
    "modelo" TEXT,
    "serial" TEXT,
    "estado" "activos"."AssetStatus" NOT NULL,
    "almacen_id" UUID,
    "custodio_id" TEXT,
    "recepcion_confirmada_en" TIMESTAMPTZ,
    "fecha_compra" DATE,
    "costo_compra_usd" DECIMAL(18,2),
    "garantia_hasta" DATE,
    "nombre_equipo" TEXT,
    "sistema_operativo" TEXT,
    "so_version" TEXT,
    "en_dominio" BOOLEAN,
    "dominio" TEXT,
    "disco_cifrado" BOOLEAN,
    "antivirus" TEXT,
    "notas" TEXT,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "activo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."componente" (
    "id" UUID NOT NULL,
    "tipo_componente_id" UUID NOT NULL,
    "marca" TEXT,
    "modelo" TEXT,
    "capacidad_gb" INTEGER,
    "serial" TEXT,
    "estado" "activos"."ComponentStatus" NOT NULL,
    "activo_id" UUID,
    "almacen_id" UUID,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "componente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."existencia" (
    "id" UUID NOT NULL,
    "categoria_id" UUID NOT NULL,
    "almacen_id" UUID,
    "custodio_id" TEXT,
    "cantidad" INTEGER NOT NULL DEFAULT 0,
    "actualizado_en" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "existencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."operacion" (
    "id" UUID NOT NULL,
    "tipo" "activos"."AssetOperationKind" NOT NULL,
    "actor_id" TEXT NOT NULL,
    "motivo" TEXT,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "operacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activos"."movimiento" (
    "id" UUID NOT NULL,
    "operacion_id" UUID NOT NULL,
    "tipo" "activos"."AssetMovementKind" NOT NULL,
    "activo_id" UUID,
    "componente_id" UUID,
    "categoria_id" UUID,
    "cantidad" INTEGER,
    "desde_almacen_id" UUID,
    "desde_custodio_id" TEXT,
    "desde_activo_id" UUID,
    "hacia_almacen_id" UUID,
    "hacia_custodio_id" TEXT,
    "hacia_activo_id" UUID,
    "ficha_antes" JSONB,
    "ficha_despues" JSONB,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimiento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "almacen_codigo_key" ON "activos"."almacen"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "almacen_general_ciudad_unico" ON "activos"."almacen"("ciudad_id") WHERE (tipo = 'GENERAL' AND activo);

-- CreateIndex
CREATE UNIQUE INDEX "almacen_transito_unico" ON "activos"."almacen"("tipo") WHERE (tipo = 'TRANSITO');

-- CreateIndex
CREATE UNIQUE INDEX "categoria_nombre_key" ON "activos"."categoria"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "tipo_componente_codigo_key" ON "activos"."tipo_componente"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "activo_etiqueta_key" ON "activos"."activo"("etiqueta");

-- CreateIndex
CREATE INDEX "activo_custodio_id_idx" ON "activos"."activo"("custodio_id");

-- CreateIndex
CREATE INDEX "activo_almacen_id_idx" ON "activos"."activo"("almacen_id");

-- CreateIndex
CREATE INDEX "componente_activo_id_idx" ON "activos"."componente"("activo_id");

-- CreateIndex
CREATE INDEX "componente_almacen_id_idx" ON "activos"."componente"("almacen_id");

-- CreateIndex
CREATE UNIQUE INDEX "existencia_almacen_unica" ON "activos"."existencia"("categoria_id", "almacen_id") WHERE (almacen_id IS NOT NULL);

-- CreateIndex
CREATE UNIQUE INDEX "existencia_custodio_unica" ON "activos"."existencia"("categoria_id", "custodio_id") WHERE (custodio_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "movimiento_operacion_id_idx" ON "activos"."movimiento"("operacion_id");

-- CreateIndex
CREATE INDEX "movimiento_activo_id_creado_en_idx" ON "activos"."movimiento"("activo_id", "creado_en");

-- CreateIndex
CREATE INDEX "movimiento_componente_id_creado_en_idx" ON "activos"."movimiento"("componente_id", "creado_en");

-- AddForeignKey
ALTER TABLE "activos"."almacen" ADD CONSTRAINT "almacen_ciudad_id_fkey" FOREIGN KEY ("ciudad_id") REFERENCES "core"."ciudad"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."numerador" ADD CONSTRAINT "numerador_ciudad_id_fkey" FOREIGN KEY ("ciudad_id") REFERENCES "core"."ciudad"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."categoria_ranura" ADD CONSTRAINT "categoria_ranura_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "activos"."categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."categoria_ranura" ADD CONSTRAINT "categoria_ranura_tipo_componente_id_fkey" FOREIGN KEY ("tipo_componente_id") REFERENCES "activos"."tipo_componente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."activo" ADD CONSTRAINT "activo_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "activos"."categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."activo" ADD CONSTRAINT "activo_almacen_id_fkey" FOREIGN KEY ("almacen_id") REFERENCES "activos"."almacen"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."activo" ADD CONSTRAINT "activo_custodio_id_fkey" FOREIGN KEY ("custodio_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."componente" ADD CONSTRAINT "componente_tipo_componente_id_fkey" FOREIGN KEY ("tipo_componente_id") REFERENCES "activos"."tipo_componente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."componente" ADD CONSTRAINT "componente_activo_id_fkey" FOREIGN KEY ("activo_id") REFERENCES "activos"."activo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."componente" ADD CONSTRAINT "componente_almacen_id_fkey" FOREIGN KEY ("almacen_id") REFERENCES "activos"."almacen"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."existencia" ADD CONSTRAINT "existencia_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "activos"."categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."existencia" ADD CONSTRAINT "existencia_almacen_id_fkey" FOREIGN KEY ("almacen_id") REFERENCES "activos"."almacen"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."existencia" ADD CONSTRAINT "existencia_custodio_id_fkey" FOREIGN KEY ("custodio_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."operacion" ADD CONSTRAINT "operacion_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_operacion_id_fkey" FOREIGN KEY ("operacion_id") REFERENCES "activos"."operacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_activo_id_fkey" FOREIGN KEY ("activo_id") REFERENCES "activos"."activo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_componente_id_fkey" FOREIGN KEY ("componente_id") REFERENCES "activos"."componente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "activos"."categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_desde_activo_id_fkey" FOREIGN KEY ("desde_activo_id") REFERENCES "activos"."activo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_hacia_activo_id_fkey" FOREIGN KEY ("hacia_activo_id") REFERENCES "activos"."activo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_desde_almacen_id_fkey" FOREIGN KEY ("desde_almacen_id") REFERENCES "activos"."almacen"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_hacia_almacen_id_fkey" FOREIGN KEY ("hacia_almacen_id") REFERENCES "activos"."almacen"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_desde_custodio_id_fkey" FOREIGN KEY ("desde_custodio_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."movimiento" ADD CONSTRAINT "movimiento_hacia_custodio_id_fkey" FOREIGN KEY ("hacia_custodio_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE SET NULL ON UPDATE CASCADE;


-- prisma/sql/assets.sql

-- REGLA: un activo está en un almacén o con una persona, nunca en los dos ni en ninguno; ASIGNADO ⇔ custodio.
ALTER TABLE activos.activo
  ADD CONSTRAINT activo_lugar_ck CHECK ((almacen_id IS NULL) <> (custodio_id IS NULL)),
  ADD CONSTRAINT activo_asignado_ck CHECK ((estado = 'ASIGNADO') = (custodio_id IS NOT NULL)),
  ADD CONSTRAINT activo_costo_ck CHECK (costo_compra_usd IS NULL OR costo_compra_usd >= 0);

-- REGLA: una pieza está instalada en un activo o suelta en un almacén; INSTALADO ⇔ activo.
ALTER TABLE activos.componente
  ADD CONSTRAINT componente_lugar_ck CHECK ((activo_id IS NULL) <> (almacen_id IS NULL)),
  ADD CONSTRAINT componente_instalado_ck CHECK ((estado = 'INSTALADO') = (activo_id IS NOT NULL)),
  ADD CONSTRAINT componente_capacidad_ck CHECK (capacidad_gb IS NULL OR capacidad_gb > 0);

ALTER TABLE activos.existencia
  ADD CONSTRAINT existencia_lugar_ck CHECK ((almacen_id IS NULL) <> (custodio_id IS NULL)),
  ADD CONSTRAINT existencia_cantidad_ck CHECK (cantidad >= 0);

ALTER TABLE activos.categoria_ranura
  ADD CONSTRAINT categoria_ranura_maximo_ck CHECK (maximo > 0);

ALTER TABLE activos.almacen
  ADD CONSTRAINT almacen_general_ciudad_ck CHECK (tipo <> 'GENERAL' OR ciudad_id IS NOT NULL);

-- REGLA: cada movimiento mueve exactamente una cosa (un activo, una pieza o una cantidad de una categoría) y tiene a
-- lo más un origen y un destino.
ALTER TABLE activos.movimiento
  ADD CONSTRAINT movimiento_objeto_ck CHECK (
    num_nonnulls(activo_id, componente_id, categoria_id) = 1
    AND (categoria_id IS NULL) = (cantidad IS NULL)
    AND (cantidad IS NULL OR cantidad > 0)
  ),
  ADD CONSTRAINT movimiento_desde_ck CHECK (num_nonnulls(desde_almacen_id, desde_custodio_id, desde_activo_id) <= 1),
  ADD CONSTRAINT movimiento_hacia_ck CHECK (num_nonnulls(hacia_almacen_id, hacia_custodio_id, hacia_activo_id) <= 1),
  ADD CONSTRAINT movimiento_ficha_ck CHECK ((tipo = 'CAMBIO_FICHA') = (ficha_despues IS NOT NULL));

CREATE FUNCTION activos.movimiento_inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% es inmutable; registra una operación nueva', TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END $$;

CREATE TRIGGER movimiento_inmutable BEFORE UPDATE OR DELETE ON activos.movimiento
  FOR EACH ROW EXECUTE FUNCTION activos.movimiento_inmutable();
CREATE TRIGGER operacion_inmutable BEFORE UPDATE OR DELETE ON activos.operacion
  FOR EACH ROW EXECUTE FUNCTION activos.movimiento_inmutable();
