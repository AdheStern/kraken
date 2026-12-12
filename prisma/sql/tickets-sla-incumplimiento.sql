-- prisma/sql/tickets-sla-incumplimiento.sql
-- Motivo del incumplimiento de un SLA (decisión 2026-12-12, AGENTS.md §2.7): el motivo va siempre con quién y cuándo
-- lo indicó, y «Otra» exige su nota.

ALTER TABLE tickets.sla_medicion ADD CONSTRAINT sla_medicion_causa_completa CHECK (
  (causa_incumplimiento IS NULL AND causa_registrada_por_id IS NULL AND causa_registrada_en IS NULL)
  OR (causa_incumplimiento IS NOT NULL AND causa_registrada_por_id IS NOT NULL AND causa_registrada_en IS NOT NULL)
);
ALTER TABLE tickets.sla_medicion ADD CONSTRAINT sla_medicion_causa_otra_con_nota CHECK (
  causa_incumplimiento IS DISTINCT FROM 'OTRA' OR length(trim(nota_incumplimiento)) > 0
);
