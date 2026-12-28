-- prisma/migrations/20261228150000_audifonos_por_unidad/migration.sql
-- Los audífonos llevan serial: pasan a seguirse por unidad, con etiqueta (AGENTS.md §2.12, decisión 2026-12-28).
-- REGLA: un tipo con existencias no cambia de seguimiento (asset-categories.ts); si las hay, TI las da de baja y
-- lo cambia en /activos/catalogo.
UPDATE activos.categoria c
SET seguimiento = 'UNIDAD'
WHERE c.nombre = 'Audífonos'
  AND c.seguimiento = 'CANTIDAD'
  AND NOT EXISTS (
    SELECT 1 FROM activos.existencia e WHERE e.categoria_id = c.id AND e.cantidad > 0
  );
