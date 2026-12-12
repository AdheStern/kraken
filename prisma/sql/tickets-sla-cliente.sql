-- prisma/sql/tickets-sla-cliente.sql
-- SLA por cliente (decisión 2026-12-12, AGENTS.md §2.7): una sola política general y una sola propia por cliente
-- para cada modalidad y prioridad; cliente_id nulo es la general, por eso NULLS NOT DISTINCT.

DROP INDEX tickets.sla_politica_unica;
CREATE UNIQUE INDEX sla_politica_unica ON tickets.sla_politica (cliente_id, modalidad, prioridad) NULLS NOT DISTINCT;
