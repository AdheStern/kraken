-- prisma/migrations/20261205160000_activos_marca_tecnologia/migration.sql
-- Marca de activos y piezas desde el catálogo de tecnologías (AGENTS.md §2.12, decisión 2026-12-04). Las marcas
-- escritas a mano que no están en el catálogo se agregan a él; la columna de texto se borra en la migración siguiente.
-- AlterTable
ALTER TABLE "activos"."activo" ADD COLUMN     "marca_id" UUID;

-- AlterTable
ALTER TABLE "activos"."componente" ADD COLUMN     "marca_id" UUID;

-- AddForeignKey
ALTER TABLE "activos"."activo" ADD CONSTRAINT "activo_marca_id_fkey" FOREIGN KEY ("marca_id") REFERENCES "core"."tecnologia"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activos"."componente" ADD CONSTRAINT "componente_marca_id_fkey" FOREIGN KEY ("marca_id") REFERENCES "core"."tecnologia"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- POR QUÉ: «dell» y «Dell » son la misma marca; se compara sin mayúsculas ni espacios en los extremos.
INSERT INTO core.tecnologia (id, nombre)
SELECT uuidv7(), m.nombre
FROM (
  SELECT DISTINCT ON (lower(btrim(marca))) btrim(marca) AS nombre
  FROM (SELECT marca FROM activos.activo UNION ALL SELECT marca FROM activos.componente) AS marcas
  WHERE btrim(coalesce(marca, '')) <> ''
  ORDER BY lower(btrim(marca)), btrim(marca)
) AS m
WHERE NOT EXISTS (SELECT 1 FROM core.tecnologia t WHERE lower(t.nombre) = lower(m.nombre));

UPDATE activos.activo a SET marca_id = t.id
FROM core.tecnologia t WHERE lower(t.nombre) = lower(btrim(a.marca));

UPDATE activos.componente c SET marca_id = t.id
FROM core.tecnologia t WHERE lower(t.nombre) = lower(btrim(c.marca));
