-- prisma/migrations/20261231150000_codigos_tickets/migration.sql
-- Códigos PRY26-012, PRY26-012-03, SOP26-0045, SOL26-0031 e INC26-003 (decisión 2026-12-31, AGENTS.md §2.6). Lo que ya
-- existe recibe el suyo por orden de creación y el ticket conserva su número anterior.
CREATE TABLE "tickets"."correlativo" (
    "serie" TEXT NOT NULL,
    "ultimo_numero" INTEGER NOT NULL,

    CONSTRAINT "correlativo_pkey" PRIMARY KEY ("serie")
);

ALTER TABLE "tickets"."proyecto" ADD COLUMN "codigo" TEXT NOT NULL DEFAULT '';
ALTER TABLE "tickets"."solicitud" ADD COLUMN "codigo" TEXT NOT NULL DEFAULT '';
ALTER TABLE "tickets"."incidente_mayor" ADD COLUMN "codigo" TEXT NOT NULL DEFAULT '';
ALTER TABLE "tickets"."ticket" ADD COLUMN "codigo" TEXT NOT NULL DEFAULT '',
ADD COLUMN "numero_anterior" INTEGER;

UPDATE tickets.proyecto t SET codigo = x.serie || '-' || lpad(x.n::text, greatest(3, length(x.n::text)), '0')
FROM (
  SELECT id, serie, row_number() OVER (PARTITION BY serie ORDER BY creado_en, id) AS n
  FROM (SELECT id, creado_en, 'PRY' || to_char(creado_en AT TIME ZONE 'America/La_Paz', 'YY') AS serie
        FROM tickets.proyecto) s
) x WHERE x.id = t.id;

UPDATE tickets.solicitud t SET codigo = x.serie || '-' || lpad(x.n::text, greatest(4, length(x.n::text)), '0')
FROM (
  SELECT id, serie, row_number() OVER (PARTITION BY serie ORDER BY creado_en, numero) AS n
  FROM (SELECT id, creado_en, numero, 'SOL' || to_char(creado_en AT TIME ZONE 'America/La_Paz', 'YY') AS serie
        FROM tickets.solicitud) s
) x WHERE x.id = t.id;

UPDATE tickets.incidente_mayor t SET codigo = x.serie || '-' || lpad(x.n::text, greatest(3, length(x.n::text)), '0')
FROM (
  SELECT id, serie, row_number() OVER (PARTITION BY serie ORDER BY creado_en, numero) AS n
  FROM (SELECT id, creado_en, numero, 'INC' || to_char(creado_en AT TIME ZONE 'America/La_Paz', 'YY') AS serie
        FROM tickets.incidente_mayor) s
) x WHERE x.id = t.id;

UPDATE tickets.ticket t SET
  numero_anterior = t.numero,
  codigo = x.serie || '-' || lpad(x.n::text, greatest(x.ancho, length(x.n::text)), '0')
FROM (
  SELECT id, serie, ancho, row_number() OVER (PARTITION BY serie ORDER BY creado_en, numero) AS n
  FROM (SELECT k.id, k.creado_en, k.numero,
               coalesce(p.codigo, 'SOP' || to_char(k.creado_en AT TIME ZONE 'America/La_Paz', 'YY')) AS serie,
               CASE WHEN p.id IS NULL THEN 4 ELSE 2 END AS ancho
        FROM tickets.ticket k LEFT JOIN tickets.proyecto p ON p.id = k.proyecto_id) s
) x WHERE x.id = t.id;

-- El correlativo de cada serie sigue desde el último código asignado.
INSERT INTO tickets.correlativo (serie, ultimo_numero)
SELECT regexp_replace(codigo, '-[0-9]+$', ''), count(*)
FROM (
  SELECT codigo FROM tickets.proyecto
  UNION ALL SELECT codigo FROM tickets.solicitud
  UNION ALL SELECT codigo FROM tickets.incidente_mayor
  UNION ALL SELECT codigo FROM tickets.ticket
) c GROUP BY 1;

CREATE UNIQUE INDEX "proyecto_codigo_key" ON "tickets"."proyecto"("codigo");
CREATE UNIQUE INDEX "solicitud_codigo_key" ON "tickets"."solicitud"("codigo");
CREATE UNIQUE INDEX "incidente_mayor_codigo_key" ON "tickets"."incidente_mayor"("codigo");
CREATE UNIQUE INDEX "ticket_codigo_key" ON "tickets"."ticket"("codigo");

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
