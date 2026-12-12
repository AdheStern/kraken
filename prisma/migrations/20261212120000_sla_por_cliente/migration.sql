-- DropIndex
DROP INDEX "tickets"."sla_politica_modalidad_prioridad_key";

-- AlterTable
ALTER TABLE "tickets"."sla_politica" ADD COLUMN     "cliente_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "sla_politica_unica" ON "tickets"."sla_politica"("cliente_id", "modalidad", "prioridad");

-- AddForeignKey
ALTER TABLE "tickets"."sla_politica" ADD CONSTRAINT "sla_politica_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "core"."cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- prisma/sql/tickets-sla-cliente.sql
-- SLA por cliente (decisión 2026-12-12, AGENTS.md §2.7): una sola política general y una sola propia por cliente
-- para cada modalidad y prioridad; cliente_id nulo es la general, por eso NULLS NOT DISTINCT.

DROP INDEX tickets.sla_politica_unica;
CREATE UNIQUE INDEX sla_politica_unica ON tickets.sla_politica (cliente_id, modalidad, prioridad) NULLS NOT DISTINCT;
