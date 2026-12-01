-- Listas de correos y teléfonos en clientes, sucursales, puestos de contacto y personas (decisión 2026-12-01). Las
-- columnas de un solo valor se conservan: su valor se copia como la entrada principal de la lista y un trigger la
-- mantiene al día mientras convivan; se borran en una migración posterior. Ningún dato se pierde.
-- AlterTable
ALTER TABLE "core"."cliente" ADD COLUMN     "correos" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "telefonos" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "core"."cliente_contacto" ADD COLUMN     "correos" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "telefonos" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "core"."cliente_sucursal" ADD COLUMN     "telefonos" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "core"."persona_contacto" ADD COLUMN     "correos_personales" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "telefonos_personales" JSONB NOT NULL DEFAULT '[]';


-- prisma/sql/core.sql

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

-- Copia de los datos actuales: cada valor pasa a ser la entrada principal de su lista.
UPDATE core.cliente
SET correos = core.lista_con_principal('[]', correo, NULL),
    telefonos = core.lista_con_principal('[]', telefono, NULL)
WHERE nullif(btrim(correo), '') IS NOT NULL OR nullif(btrim(telefono), '') IS NOT NULL;
UPDATE core.cliente_sucursal
SET telefonos = core.lista_con_principal('[]', telefono, NULL)
WHERE nullif(btrim(telefono), '') IS NOT NULL;
UPDATE core.cliente_contacto
SET correos = core.lista_con_principal('[]', correo, NULL),
    telefonos = core.lista_con_principal('[]', telefono, NULL)
WHERE nullif(btrim(correo), '') IS NOT NULL OR nullif(btrim(telefono), '') IS NOT NULL;
UPDATE core.persona_contacto
SET correos_personales = core.lista_con_principal('[]', correo_personal, 'PERSONAL'),
    telefonos_personales = core.lista_con_principal('[]', telefono_personal, 'PERSONAL')
WHERE nullif(btrim(correo_personal), '') IS NOT NULL OR nullif(btrim(telefono_personal), '') IS NOT NULL;
