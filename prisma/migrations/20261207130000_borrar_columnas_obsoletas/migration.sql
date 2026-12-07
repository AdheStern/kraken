-- prisma/migrations/20261207130000_borrar_columnas_obsoletas/migration.sql
-- Borra las columnas que quedaron solo para la versión anterior durante el despliegue nodo a nodo, ya desplegada la
-- que no las usa: correo y teléfono de un solo valor y tenant (decisiones 2026-11-30 y 2026-12-01), marca en texto de
-- activos y piezas (decisión 2026-12-04) y preventa y postventa de un solo usuario (decisión 2026-12-07).

-- POR QUÉ: los triggers copiaban la columna de un valor a su lista; sin la columna no tienen qué copiar.
DROP TRIGGER sincronizar_correos ON core.cliente;
DROP TRIGGER sincronizar_telefonos ON core.cliente;
DROP TRIGGER sincronizar_telefonos ON core.cliente_sucursal;
DROP TRIGGER sincronizar_correos ON core.cliente_contacto;
DROP TRIGGER sincronizar_telefonos ON core.cliente_contacto;
DROP TRIGGER sincronizar_correos ON core.persona_contacto;
DROP TRIGGER sincronizar_telefonos ON core.persona_contacto;
DROP FUNCTION core.sincronizar_lista_contacto();
DROP FUNCTION core.lista_con_principal(jsonb, text, text);

-- AlterTable
ALTER TABLE "activos"."activo" DROP COLUMN "marca";

-- AlterTable
ALTER TABLE "activos"."componente" DROP COLUMN "marca";

-- AlterTable
ALTER TABLE "core"."cliente" DROP COLUMN "correo",
DROP COLUMN "telefono",
DROP COLUMN "tenant";

-- AlterTable
ALTER TABLE "core"."cliente_sucursal" DROP COLUMN "telefono";

-- AlterTable
ALTER TABLE "core"."persona_contacto" DROP COLUMN "correo_personal",
DROP COLUMN "telefono_personal";

-- AlterTable
ALTER TABLE "core"."cliente_contacto" DROP COLUMN "correo",
DROP COLUMN "telefono";

-- AlterTable
ALTER TABLE "cv"."version" DROP COLUMN "postventa_id",
DROP COLUMN "preventa_id";

