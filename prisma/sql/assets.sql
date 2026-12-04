-- prisma/sql/assets.sql
-- Restricciones del esquema activos: un solo lugar por activo, pieza y existencia, y libro inmutable (AGENTS.md §2.12).

-- REGLA: un activo está en un almacén o con una persona, nunca en los dos ni en ninguno; ASIGNADO ⇔ custodio.
ALTER TABLE activos.activo
  ADD CONSTRAINT activo_lugar_ck CHECK ((almacen_id IS NULL) <> (custodio_id IS NULL)),
  ADD CONSTRAINT activo_asignado_ck CHECK ((estado = 'ASIGNADO') = (custodio_id IS NOT NULL)),
  ADD CONSTRAINT activo_costo_ck CHECK (costo_compra_usd IS NULL OR costo_compra_usd >= 0),
  ADD CONSTRAINT activo_capacidad_ck CHECK (capacidad_gb IS NULL OR capacidad_gb > 0);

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

-- (etiqueta DIMA-nnnnn, decisión 2026-12-03) correlativo único: una sola fila.
ALTER TABLE activos.correlativo_etiqueta ADD CONSTRAINT correlativo_etiqueta_unica_ck CHECK (id = 1);

-- (solicitudes, §2.12) decidida con su decisor y fecha; atendida con su operación; reemplazo o devolución con equipo.
ALTER TABLE activos.solicitud
  ADD CONSTRAINT solicitud_decision_ck CHECK ((decidido_por_id IS NULL) = (decidido_en IS NULL)),
  ADD CONSTRAINT solicitud_atendida_ck CHECK ((estado = 'ATENDIDA') = (operacion_id IS NOT NULL)),
  ADD CONSTRAINT solicitud_equipo_ck CHECK (tipo = 'NUEVO' OR activo_id IS NOT NULL);

-- (traspasos y bajas, §2.12)
ALTER TABLE activos.traspaso
  ADD CONSTRAINT traspaso_almacenes_distintos_ck CHECK (almacen_origen_id <> almacen_destino_id),
  ADD CONSTRAINT traspaso_recibido_ck CHECK ((estado = 'RECIBIDO') = (recibido_en IS NOT NULL AND recibido_por_id IS NOT NULL));
ALTER TABLE activos.traspaso_linea
  ADD CONSTRAINT traspaso_linea_objeto_ck CHECK (num_nonnulls(activo_id, componente_id) = 1);
ALTER TABLE activos.solicitud_baja
  ADD CONSTRAINT solicitud_baja_decision_ck CHECK ((estado = 'PENDIENTE') = (decidido_en IS NULL));

-- REGLA: un cambio de condición guarda el antes y el después juntos (AGENTS.md §2.12).
ALTER TABLE activos.movimiento
  ADD CONSTRAINT movimiento_condicion_ck CHECK ((condicion_antes IS NULL) = (condicion_despues IS NULL));
-- REGLA: un cambio de etiqueta guarda la anterior y la nueva juntas (AGENTS.md §2.12).
ALTER TABLE activos.movimiento
  ADD CONSTRAINT movimiento_etiqueta_ck CHECK ((etiqueta_antes IS NULL) = (etiqueta_despues IS NULL));
