-- IDs de cliente por fabricante en lugar del tenant de texto (decisión 2026-11-30). La columna tenant queda hasta la
-- próxima migración: la versión anterior de la app la lee mientras se despliega nodo a nodo.
-- AlterTable
ALTER TABLE "core"."cliente" ADD COLUMN     "ids_fabricante" JSONB NOT NULL DEFAULT '[]';

-- POR QUÉ: el tenant era el de Microsoft 365 o Azure; pasa a una fila de MICROSOFT (o sin tecnología si no está).
UPDATE core.cliente c
SET ids_fabricante = jsonb_build_array(jsonb_build_object(
  'technologyId', (SELECT t.id::text FROM core.tecnologia t WHERE upper(t.nombre) = 'MICROSOFT' LIMIT 1),
  'label', 'Tenant',
  'value', btrim(c.tenant)
))
WHERE nullif(btrim(c.tenant), '') IS NOT NULL;

-- prisma/sql/core.sql
ALTER TABLE core.cliente
  ADD CONSTRAINT cliente_ids_fabricante_ck CHECK (jsonb_typeof(ids_fabricante) = 'array');
