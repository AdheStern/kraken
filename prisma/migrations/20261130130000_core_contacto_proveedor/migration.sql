-- Contactos de proveedores en la misma tabla de puestos que los de clientes (decisión 2026-11-30): cliente_id pasa a
-- ser opcional y un CHECK exige exactamente uno de los dos. Compatible con la versión anterior: sus filas no cambian.
-- AlterTable
ALTER TABLE "core"."cliente_contacto" ADD COLUMN     "proveedor_id" UUID,
ALTER COLUMN "cliente_id" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "cliente_contacto_proveedor_id_idx" ON "core"."cliente_contacto"("proveedor_id");

-- CreateIndex
CREATE UNIQUE INDEX "puesto_activo_proveedor_unico" ON "core"."cliente_contacto"("persona_id", "proveedor_id") WHERE (activo);

-- AddForeignKey
ALTER TABLE "core"."cliente_contacto" ADD CONSTRAINT "cliente_contacto_proveedor_id_fkey" FOREIGN KEY ("proveedor_id") REFERENCES "core"."proveedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- prisma/sql/core.sql
ALTER TABLE core.cliente_contacto
  ADD CONSTRAINT cliente_contacto_empresa_ck CHECK (num_nonnulls(cliente_id, proveedor_id) = 1),
  ADD CONSTRAINT cliente_contacto_sucursal_ck CHECK (sucursal_id IS NULL OR cliente_id IS NOT NULL);
