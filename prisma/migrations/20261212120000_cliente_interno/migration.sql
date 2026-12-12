-- Cliente interno: la propia DIMA para sus tickets internos, a lo sumo uno (AGENTS.md §2.6, decisión 2026-12-12).
-- AlterTable
ALTER TABLE "core"."cliente" ADD COLUMN     "es_interno" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "cliente_interno_unico" ON "core"."cliente"("es_interno") WHERE (es_interno);
