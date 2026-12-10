-- prisma/sql/tickets-incidentes.sql
-- Incidente mayor (decisión 2026-12-10, AGENTS.md §2.6): las actualizaciones públicas son inmutables porque ya se
-- replicaron como comentarios en los tickets; resuelto exige su resumen.

ALTER TABLE tickets.incidente_mayor ADD CONSTRAINT incidente_mayor_resuelto_ck CHECK (
  estado = 'ACTIVO'
  OR (resuelto_en IS NOT NULL AND resuelto_por_id IS NOT NULL
      AND length(btrim(coalesce(resumen_resolucion, ''))) > 0)
);

CREATE FUNCTION tickets.incidente_actualizacion_inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'tickets.incidente_mayor_actualizacion es inmutable; publica una actualización nueva'
    USING ERRCODE = 'check_violation';
END $$;

CREATE TRIGGER incidente_actualizacion_inmutable BEFORE UPDATE OR DELETE ON tickets.incidente_mayor_actualizacion
  FOR EACH ROW EXECUTE FUNCTION tickets.incidente_actualizacion_inmutable();
