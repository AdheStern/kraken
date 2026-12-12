// src/features/sla/types.ts
// Tipos de presentación de las políticas de SLA y del semáforo de un ticket (minutos enteros, fechas ISO).
import type {
  BagModality,
  SlaBreachCause,
  SlaKind,
  SlaStatus,
  TicketPriority,
} from "@/generated/prisma/enums";

export type SlaPolicyRow = {
  modality: BagModality;
  priority: TicketPriority;
  firstResponseMinutes: number | null;
  resolutionMinutes: number | null;
  isActive: boolean;
};

// Política propia de un cliente con la general que rige mientras la propia no esté activa (decisión 2026-12-12).
export type CustomerSlaRow = SlaPolicyRow & { general: SlaPolicyRow };

export type SlaBadgeData = {
  kind: SlaKind;
  status: SlaStatus;
  elapsedMinutes: number;
  targetMinutes: number;
  dueAt: string | null;
  // POR QUÉ: se calcula en el servidor con el parámetro sla.alerta_pct, el mismo del aviso.
  isWarning: boolean;
  // Motivo del incumplimiento, solo en el detalle del ticket (decisión 2026-12-12); null si nadie lo indicó.
  breach?: {
    cause: SlaBreachCause;
    note: string | null;
    byName: string;
  } | null;
};
