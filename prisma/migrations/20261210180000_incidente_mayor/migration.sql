-- CreateEnum
CREATE TYPE "tickets"."MajorIncidentStatus" AS ENUM ('ACTIVO', 'RESUELTO');

-- AlterTable
ALTER TABLE "tickets"."ticket" ADD COLUMN     "incidente_mayor_id" UUID;

-- CreateTable
CREATE TABLE "tickets"."incidente_mayor" (
    "id" UUID NOT NULL,
    "numero" SERIAL NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion_publica" TEXT NOT NULL,
    "notas_internas" TEXT,
    "tecnologia_id" UUID,
    "prioridad" "tickets"."TicketPriority" NOT NULL,
    "estado" "tickets"."MajorIncidentStatus" NOT NULL DEFAULT 'ACTIVO',
    "creado_por_id" TEXT NOT NULL,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ NOT NULL,
    "resuelto_por_id" TEXT,
    "resuelto_en" TIMESTAMPTZ,
    "resumen_resolucion" TEXT,

    CONSTRAINT "incidente_mayor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tickets"."incidente_mayor_area" (
    "incidente_id" UUID NOT NULL,
    "area_id" UUID NOT NULL,

    CONSTRAINT "incidente_mayor_area_pkey" PRIMARY KEY ("incidente_id","area_id")
);

-- CreateTable
CREATE TABLE "tickets"."incidente_mayor_actualizacion" (
    "id" UUID NOT NULL,
    "incidente_id" UUID NOT NULL,
    "autor_id" TEXT NOT NULL,
    "contenido" TEXT NOT NULL,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incidente_mayor_actualizacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "incidente_mayor_numero_key" ON "tickets"."incidente_mayor"("numero");

-- CreateIndex
CREATE INDEX "incidente_mayor_estado_idx" ON "tickets"."incidente_mayor"("estado");

-- CreateIndex
CREATE INDEX "incidente_mayor_actualizacion_incidente_id_creado_en_idx" ON "tickets"."incidente_mayor_actualizacion"("incidente_id", "creado_en");

-- CreateIndex
CREATE INDEX "ticket_incidente_mayor_id_idx" ON "tickets"."ticket"("incidente_mayor_id");

-- AddForeignKey
ALTER TABLE "tickets"."incidente_mayor" ADD CONSTRAINT "incidente_mayor_tecnologia_id_fkey" FOREIGN KEY ("tecnologia_id") REFERENCES "core"."tecnologia"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."incidente_mayor" ADD CONSTRAINT "incidente_mayor_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."incidente_mayor" ADD CONSTRAINT "incidente_mayor_resuelto_por_id_fkey" FOREIGN KEY ("resuelto_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."incidente_mayor_area" ADD CONSTRAINT "incidente_mayor_area_incidente_id_fkey" FOREIGN KEY ("incidente_id") REFERENCES "tickets"."incidente_mayor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."incidente_mayor_area" ADD CONSTRAINT "incidente_mayor_area_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "core"."area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."incidente_mayor_actualizacion" ADD CONSTRAINT "incidente_mayor_actualizacion_incidente_id_fkey" FOREIGN KEY ("incidente_id") REFERENCES "tickets"."incidente_mayor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."incidente_mayor_actualizacion" ADD CONSTRAINT "incidente_mayor_actualizacion_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."ticket" ADD CONSTRAINT "ticket_incidente_mayor_id_fkey" FOREIGN KEY ("incidente_mayor_id") REFERENCES "tickets"."incidente_mayor"("id") ON DELETE SET NULL ON UPDATE CASCADE;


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
