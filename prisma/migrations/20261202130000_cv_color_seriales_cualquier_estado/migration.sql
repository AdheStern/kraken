-- prisma/migrations/20261202130000_cv_color_seriales_cualquier_estado/migration.sql
-- El color de fila y los seriales de las líneas se cambian en cualquier estado de la versión salvo ANULADA
-- (AGENTS.md §2.3, decisión 2026-12-02). Solo cambian los triggers; ninguna columna.

-- prisma/sql/cv.sql: el trigger de líneas admite cambiar solo GROSS UP, RET DIMA, el rango de activación y el color
-- en cualquier estado
CREATE OR REPLACE FUNCTION cv.bloquear_version_cerrada() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_posventa text[] := CASE TG_TABLE_NAME
    WHEN 'linea' THEN ARRAY['observaciones', 'po_numero', 'bc', 'activacion_inicio', 'activacion_fin']
    WHEN 'leasing_linea' THEN ARRAY['notas', 'seriales', 'po_numero']
    ELSE ARRAY[]::text[]
  END;
  v_cualquier_estado text[] := ARRAY['gross_up', 'ret_dima', 'activacion_inicio', 'activacion_fin', 'color'];
BEGIN
  -- REGLA: GROSS UP y RET DIMA (§2.3, decisión 2026-11-16), el rango de activación (decisión 2026-11-27) y el color
  -- de fila (decisión 2026-12-02) se corrigen en cualquier estado de la versión.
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

-- prisma/sql/cv.sql: los seriales de una línea se agregan y quitan en cualquier estado salvo ANULADA
-- REGLA: cambiar un serial es quitarlo y agregarlo (decisión 2026-12-02); un UPDATE sigue exigiendo el borrador.
-- TRAMPA: en el borrado en cascada de un borrador la línea ya no existe; el estado sale NULL y se permite.
CREATE OR REPLACE FUNCTION cv.bloquear_serial_version_cerrada() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_linea uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.linea_id ELSE NEW.linea_id END;
  v_estado text := (SELECT v.estado::text FROM cv.linea l JOIN cv.version v ON v.id = l.version_id WHERE l.id = v_linea);
BEGIN
  IF TG_OP IN ('INSERT', 'DELETE') AND v_estado IS DISTINCT FROM 'ANULADA' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM cv.exigir_version_borrador((SELECT version_id FROM cv.linea WHERE id = OLD.linea_id));
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM cv.exigir_version_borrador((SELECT version_id FROM cv.linea WHERE id = NEW.linea_id));
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
