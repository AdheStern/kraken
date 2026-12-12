// src/features/sla/sla-breach-labels.ts
// Etiquetas en español de los motivos de incumplimiento del SLA (AGENTS.md §2.7, decisión 2026-12-12).
import type { SlaBreachCause } from "@/generated/prisma/enums";

export const BREACH_CAUSE_LABELS: Record<SlaBreachCause, string> = {
  FALTA_PERSONAL: "Falta de personal",
  ESPERA_REPUESTO: "Espera de un repuesto",
  DEPENDE_FABRICANTE: "Depende del fabricante",
  DEMORA_CLIENTE: "Demora del cliente sin pausar",
  MAL_PRIORIZADO: "Prioridad mal asignada",
  ESCALAMIENTO_TARDIO: "Escalamiento tardío",
  COMPLEJIDAD: "Mayor complejidad de la prevista",
  OTRA: "Otra",
};

export const BREACH_CAUSES = Object.keys(
  BREACH_CAUSE_LABELS,
) as SlaBreachCause[];
