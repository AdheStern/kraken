-- Trabajo coordinado para una fecha (AGENTS.md §2.6, decisión 2026-12-31): opcional; la duración y el SLA cuentan
-- desde ella. Compatible con la versión anterior de la app, que la ignora.
ALTER TABLE "tickets"."ticket" ADD COLUMN "programado_para" TIMESTAMPTZ;
