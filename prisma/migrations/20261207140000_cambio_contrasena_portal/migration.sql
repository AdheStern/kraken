-- prisma/migrations/20261207140000_cambio_contrasena_portal/migration.sql
-- Marca las cuentas del portal cuya contraseña fijó el administrador: deben cambiarla al entrar (§2.11).

-- AlterTable
ALTER TABLE "core"."usuario_perfil" ADD COLUMN "debe_cambiar_contrasena" BOOLEAN NOT NULL DEFAULT false;

-- POR QUÉ: las cuentas que ya existen recibieron su contraseña del administrador.
UPDATE "core"."usuario_perfil" p
SET "debe_cambiar_contrasena" = true
WHERE EXISTS (
  SELECT 1 FROM "core"."usuario_rol" ur
  JOIN "core"."rol" r ON r.id = ur.rol_id
  WHERE ur.usuario_id = p.usuario_id AND r.codigo = 'CLIENTE'
);
