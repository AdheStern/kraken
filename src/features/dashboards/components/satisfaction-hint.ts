// src/features/dashboards/components/satisfaction-hint.ts
// Texto bajo la satisfacción del cliente: respuestas, las que quedaron sin respuesta en el plazo con su tasa de
// respuesta y la nota media (AGENTS.md §2.11, §6, decisión 2026-12-09).
import type { OperationsDashboard } from "../types";

export function satisfactionHint(
  s: OperationsDashboard["satisfaction"],
): string {
  if (s.answers === 0 && s.unanswered === 0)
    return "Sin respuestas de conformidad en el periodo";
  const unanswered =
    s.unanswered > 0
      ? ` · ${s.unanswered} sin respuesta (responde el ${s.responseRatePct}%)`
      : "";
  return `${s.answers} respuestas${unanswered} · nota media ${s.averageRating ?? "—"} de 5`;
}
