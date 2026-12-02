-- prisma/migrations/20261202140000_cv_facturacion_linea/migration.sql
-- N° de factura y cobro al cliente por línea del CV, que lleva Administración en cualquier estado de la versión
-- salvo ANULADA (AGENTS.md §2.1 y §2.3, decisión 2026-12-02).
ALTER TABLE "cv"."linea" ADD COLUMN "factura_numero" VARCHAR(60),
ADD COLUMN "cobrado_en" TIMESTAMPTZ,
ADD COLUMN "cobrado_por_id" TEXT;

ALTER TABLE "cv"."linea" ADD CONSTRAINT "linea_cobrado_por_id_fkey" FOREIGN KEY ("cobrado_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- prisma/sql/cv.sql: cobrada con quién la marcó, o sin cobrar del todo
ALTER TABLE cv.linea
  ADD CONSTRAINT linea_cobro_ck CHECK ((cobrado_en IS NULL) = (cobrado_por_id IS NULL));

-- prisma/sql/cv.sql: el trigger de líneas admite la facturación en cualquier estado
CREATE OR REPLACE FUNCTION cv.bloquear_version_cerrada() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_posventa text[] := CASE TG_TABLE_NAME
    WHEN 'linea' THEN ARRAY['observaciones', 'po_numero', 'bc', 'activacion_inicio', 'activacion_fin']
    WHEN 'leasing_linea' THEN ARRAY['notas', 'seriales', 'po_numero']
    ELSE ARRAY[]::text[]
  END;
  v_cualquier_estado text[] := ARRAY['gross_up', 'ret_dima', 'activacion_inicio', 'activacion_fin', 'color',
    'factura_numero', 'cobrado_en', 'cobrado_por_id'];
BEGIN
  -- REGLA: GROSS UP y RET DIMA (§2.3, decisión 2026-11-16), el rango de activación (decisión 2026-11-27), el color
  -- de fila y la facturación (decisión 2026-12-02) se corrigen en cualquier estado de la versión.
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'linea'
    AND (to_jsonb(NEW) - v_cualquier_estado) = (to_jsonb(OLD) - v_cualquier_estado) THEN
    RETURN NEW;
  END IF;
  -- REGLA: los vendedores son parte de la cabecera y se corrigen en cualquier estado (§2.3, decisión 2026-11-03).
  IF TG_TABLE_NAME = 'version_vendedor' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'UPDATE' AND cardinality(v_posventa) > 0
    AND (to_jsonb(NEW) - v_posventa) = (to_jsonb(OLD) - v_posventa)
    AND cv.admite_datos_posventa(NEW.version_id) THEN
    RETURN NEW;
  END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM cv.exigir_version_borrador(OLD.version_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM cv.exigir_version_borrador(NEW.version_id);
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
