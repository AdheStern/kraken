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
