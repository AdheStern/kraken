-- prisma/sql/tickets-codigo.sql
-- Códigos de proyectos, tickets, solicitudes e incidentes (decisión 2026-12-31, AGENTS.md §2.6): se asignan al insertar
-- y no cambian. En un trigger y no en la app para que un nodo con la versión anterior también los asigne al desplegar.

-- REGLA: correlativo con bloqueo de fila, nunca MAX()+1 ni reutilizado. El ancho es mínimo: el 100 sigue al 99.
CREATE FUNCTION tickets.siguiente_codigo(p_serie text, p_ancho int) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  n int;
BEGIN
  INSERT INTO tickets.correlativo AS c (serie, ultimo_numero) VALUES (p_serie, 1)
  ON CONFLICT (serie) DO UPDATE SET ultimo_numero = c.ultimo_numero + 1
  RETURNING c.ultimo_numero INTO n;
  RETURN p_serie || '-' || lpad(n::text, greatest(p_ancho, length(n::text)), '0');
END $$;

-- POR QUÉ: el año es el de la creación en La Paz; la carga histórica trae su fecha real.
CREATE FUNCTION tickets.serie_anual(p_prefijo text, p_creado timestamptz) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT p_prefijo || to_char(p_creado AT TIME ZONE 'America/La_Paz', 'YY');
$$;

CREATE FUNCTION tickets.asignar_codigo() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.codigo := tickets.siguiente_codigo(tickets.serie_anual(TG_ARGV[0], NEW.creado_en), TG_ARGV[1]::int);
  RETURN NEW;
END $$;

CREATE FUNCTION tickets.asignar_codigo_ticket() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  proyecto text;
BEGIN
  SELECT p.codigo INTO proyecto FROM tickets.proyecto p WHERE p.id = NEW.proyecto_id;
  NEW.codigo := CASE
    WHEN proyecto IS NULL THEN tickets.siguiente_codigo(tickets.serie_anual('SOP', NEW.creado_en), 4)
    ELSE tickets.siguiente_codigo(proyecto, 2)
  END;
  RETURN NEW;
END $$;

CREATE FUNCTION tickets.codigo_inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'El código de tickets.% no cambia', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END $$;

CREATE TRIGGER asignar_codigo BEFORE INSERT ON tickets.proyecto
  FOR EACH ROW EXECUTE FUNCTION tickets.asignar_codigo('PRY', '3');
CREATE TRIGGER asignar_codigo BEFORE INSERT ON tickets.solicitud
  FOR EACH ROW EXECUTE FUNCTION tickets.asignar_codigo('SOL', '4');
CREATE TRIGGER asignar_codigo BEFORE INSERT ON tickets.incidente_mayor
  FOR EACH ROW EXECUTE FUNCTION tickets.asignar_codigo('INC', '3');
CREATE TRIGGER asignar_codigo BEFORE INSERT ON tickets.ticket
  FOR EACH ROW EXECUTE FUNCTION tickets.asignar_codigo_ticket();

CREATE TRIGGER codigo_inmutable BEFORE UPDATE OF codigo ON tickets.proyecto
  FOR EACH ROW WHEN (OLD.codigo IS DISTINCT FROM NEW.codigo) EXECUTE FUNCTION tickets.codigo_inmutable();
CREATE TRIGGER codigo_inmutable BEFORE UPDATE OF codigo ON tickets.solicitud
  FOR EACH ROW WHEN (OLD.codigo IS DISTINCT FROM NEW.codigo) EXECUTE FUNCTION tickets.codigo_inmutable();
CREATE TRIGGER codigo_inmutable BEFORE UPDATE OF codigo ON tickets.incidente_mayor
  FOR EACH ROW WHEN (OLD.codigo IS DISTINCT FROM NEW.codigo) EXECUTE FUNCTION tickets.codigo_inmutable();
CREATE TRIGGER codigo_inmutable BEFORE UPDATE OF codigo ON tickets.ticket
  FOR EACH ROW WHEN (OLD.codigo IS DISTINCT FROM NEW.codigo) EXECUTE FUNCTION tickets.codigo_inmutable();
