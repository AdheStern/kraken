-- prisma/sql/core.sql
-- Restricciones del esquema core que Prisma no expresa: rangos de franjas y unicidad con columnas nulas.

ALTER TABLE core.horario_franja
  ADD CONSTRAINT horario_franja_dia_semana_ck CHECK (dia_semana BETWEEN 1 AND 7),
  ADD CONSTRAINT horario_franja_rango_ck CHECK (minuto_inicio >= 0 AND minuto_inicio < minuto_fin AND minuto_fin <= 1440);

-- POR QUÉ: area_id y ciudad_id nulos significan "sin área" o "nacional"; con NULLS DISTINCT se podrían duplicar.
DROP INDEX core.usuario_rol_unico;
CREATE UNIQUE INDEX usuario_rol_unico ON core.usuario_rol (usuario_id, rol_id, area_id) NULLS NOT DISTINCT;

DROP INDEX core.grupo_entra_rol_unico;
CREATE UNIQUE INDEX grupo_entra_rol_unico ON core.grupo_entra_rol (grupo_entra_id, rol_id, area_id) NULLS NOT DISTINCT;

DROP INDEX core.feriado_unico;
CREATE UNIQUE INDEX feriado_unico ON core.feriado (fecha, ciudad_id) NULLS NOT DISTINCT;

-- POR QUÉ: los IDs por fabricante son JSON sin esquema en la base (decisión 2026-11-30); al menos siempre una lista.
ALTER TABLE core.cliente
  ADD CONSTRAINT cliente_ids_fabricante_ck CHECK (jsonb_typeof(ids_fabricante) = 'array');

-- REGLA: un puesto de contacto es de un cliente o de un proveedor, nunca de ambos ni de ninguno; la sucursal es solo
-- de clientes (decisión 2026-11-30).
ALTER TABLE core.cliente_contacto
  ADD CONSTRAINT cliente_contacto_empresa_ck CHECK (num_nonnulls(cliente_id, proveedor_id) = 1),
  ADD CONSTRAINT cliente_contacto_sucursal_ck CHECK (sucursal_id IS NULL OR cliente_id IS NOT NULL);

-- Listas de correos y teléfonos (decisión 2026-12-01). Cada entrada es { value, type, label, isPrimary } y, si la
-- lista no está vacía, exactamente una es la principal: la que prellena el CV y la documentación.
ALTER TABLE core.cliente
  ADD CONSTRAINT cliente_correos_ck CHECK (jsonb_typeof(correos) = 'array'),
  ADD CONSTRAINT cliente_telefonos_ck CHECK (jsonb_typeof(telefonos) = 'array');
ALTER TABLE core.cliente_sucursal
  ADD CONSTRAINT cliente_sucursal_telefonos_ck CHECK (jsonb_typeof(telefonos) = 'array');
ALTER TABLE core.cliente_contacto
  ADD CONSTRAINT cliente_contacto_correos_ck CHECK (jsonb_typeof(correos) = 'array'),
  ADD CONSTRAINT cliente_contacto_telefonos_ck CHECK (jsonb_typeof(telefonos) = 'array');
ALTER TABLE core.persona_contacto
  ADD CONSTRAINT persona_contacto_correos_ck CHECK (jsonb_typeof(correos_personales) = 'array'),
  ADD CONSTRAINT persona_contacto_telefonos_ck CHECK (jsonb_typeof(telefonos_personales) = 'array');

-- La lista con p_valor como principal: si ya está, pasa a serlo; si no, reemplaza el valor de la principal
-- (conserva su etiqueta) o entra primera. Sin valor, se quita la principal y la siguiente pasa a serlo.
CREATE OR REPLACE FUNCTION core.lista_con_principal(p_lista jsonb, p_valor text, p_tipo text)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  v_lista jsonb := coalesce(p_lista, '[]'::jsonb);
  v_valor text := nullif(btrim(p_valor), '');
  v_resto jsonb;
BEGIN
  IF v_valor IS NULL THEN
    SELECT coalesce(jsonb_agg(e ORDER BY i), '[]'::jsonb) INTO v_resto
      FROM jsonb_array_elements(v_lista) WITH ORDINALITY AS t(e, i)
      WHERE NOT coalesce((e->>'isPrimary')::boolean, false);
    IF jsonb_array_length(v_resto) > 0 THEN
      v_resto := jsonb_set(v_resto, '{0,isPrimary}', 'true'::jsonb);
    END IF;
    RETURN v_resto;
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_lista) e WHERE lower(e->>'value') = lower(v_valor)) THEN
    RETURN (SELECT jsonb_agg(jsonb_set(e, '{isPrimary}', to_jsonb(lower(e->>'value') = lower(v_valor))) ORDER BY i)
      FROM jsonb_array_elements(v_lista) WITH ORDINALITY AS t(e, i));
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_lista) e WHERE coalesce((e->>'isPrimary')::boolean, false)) THEN
    RETURN (SELECT jsonb_agg(CASE WHEN coalesce((e->>'isPrimary')::boolean, false)
                                  THEN jsonb_set(e, '{value}', to_jsonb(v_valor)) ELSE e END ORDER BY i)
      FROM jsonb_array_elements(v_lista) WITH ORDINALITY AS t(e, i));
  END IF;
  RETURN jsonb_build_array(jsonb_build_object('value', v_valor, 'type', p_tipo, 'label', NULL, 'isPrimary', true))
    || v_lista;
END $$;

-- TRAMPA: mientras convivan la columna de un solo valor y su lista (despliegue nodo a nodo), un cambio que solo toca
-- la columna (la versión anterior de la app) se copia a la entrada principal; si la app cambia la lista, manda ella.
-- Argumentos: columna de un valor, columna de la lista y tipo de las entradas nuevas ('' = sin tipo).
CREATE OR REPLACE FUNCTION core.sincronizar_lista_contacto() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_escalar text := TG_ARGV[0];
  v_lista text := TG_ARGV[1];
  v_tipo text := nullif(TG_ARGV[2], '');
  v_nuevo jsonb := to_jsonb(NEW);
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (v_nuevo->v_escalar) IS NOT DISTINCT FROM (to_jsonb(OLD)->v_escalar)
       OR (v_nuevo->v_lista) IS DISTINCT FROM (to_jsonb(OLD)->v_lista) THEN
      RETURN NEW;
    END IF;
  ELSIF jsonb_array_length(coalesce(v_nuevo->v_lista, '[]'::jsonb)) > 0 THEN
    RETURN NEW;
  END IF;
  RETURN jsonb_populate_record(NEW, jsonb_build_object(
    v_lista, core.lista_con_principal(v_nuevo->v_lista, v_nuevo->>v_escalar, v_tipo)));
END $$;

CREATE TRIGGER sincronizar_correos BEFORE INSERT OR UPDATE ON core.cliente
  FOR EACH ROW EXECUTE FUNCTION core.sincronizar_lista_contacto('correo', 'correos', '');
CREATE TRIGGER sincronizar_telefonos BEFORE INSERT OR UPDATE ON core.cliente
  FOR EACH ROW EXECUTE FUNCTION core.sincronizar_lista_contacto('telefono', 'telefonos', '');
CREATE TRIGGER sincronizar_telefonos BEFORE INSERT OR UPDATE ON core.cliente_sucursal
  FOR EACH ROW EXECUTE FUNCTION core.sincronizar_lista_contacto('telefono', 'telefonos', '');
CREATE TRIGGER sincronizar_correos BEFORE INSERT OR UPDATE ON core.cliente_contacto
  FOR EACH ROW EXECUTE FUNCTION core.sincronizar_lista_contacto('correo', 'correos', '');
CREATE TRIGGER sincronizar_telefonos BEFORE INSERT OR UPDATE ON core.cliente_contacto
  FOR EACH ROW EXECUTE FUNCTION core.sincronizar_lista_contacto('telefono', 'telefonos', '');
CREATE TRIGGER sincronizar_correos BEFORE INSERT OR UPDATE ON core.persona_contacto
  FOR EACH ROW EXECUTE FUNCTION core.sincronizar_lista_contacto('correo_personal', 'correos_personales', 'PERSONAL');
CREATE TRIGGER sincronizar_telefonos BEFORE INSERT OR UPDATE ON core.persona_contacto
  FOR EACH ROW EXECUTE FUNCTION core.sincronizar_lista_contacto('telefono_personal', 'telefonos_personales', 'PERSONAL');
