// src/features/tickets/customer-portal-types.ts
// Tipos de presentación del portal de clientes (AGENTS.md §2.11): solo lo que el cliente puede ver. Nunca
// registros de tiempo, subtareas, comentarios internos, bolsas por ticket ni montos.
import type {
  SlaStatus,
  TicketPriority,
  TicketStatus,
} from "@/generated/prisma/enums";

export type CustomerTicketRow = {
  id: string;
  code: string;
  title: string;
  status: TicketStatus;
  priority: TicketPriority;
  ownerName: string | null;
  createdAt: string;
  // Fecha coordinada para el trabajo (§2.6); null si no se programó.
  scheduledFor: string | null;
  closedAt: string | null;
  // Horas descontadas de sus bolsas, en minutos; 0 mientras no se cierra.
  chargedMinutes: number;
  // Espera su conformidad: resuelto sin respuesta o cerrado dentro del plazo (§2.11, decisión 2026-12-09).
  awaitsAnswer: boolean;
};

export type CustomerTicketDetail = CustomerTicketRow & {
  description: string;
  resolvedAt: string | null;
  sla: { kind: "PRIMERA_RESPUESTA" | "RESOLUCION"; status: SlaStatus }[];
  comments: {
    id: string;
    authorName: string;
    body: string;
    createdAt: string;
  }[];
  attachments: {
    id: string;
    fileName: string;
    sizeBytes: number;
    createdAt: string;
  }[];
  // Comenta y adjunta si su empresa lo permite y hay dónde guardar archivos (§2.11, ADR-16).
  canComment: boolean;
  filesEnabled: boolean;
  // Respuesta a la última resolución; canAnswer si su ventana sigue abierta y aún no respondió (§2.11).
  // deadline: último día "yyyy-MM-dd" del plazo; isClosed: DIMA ya lo cerró y un «no conforme» no lo reabre.
  conformity: {
    canAnswer: boolean;
    deadline: string | null;
    isClosed: boolean;
    answer: { isSatisfied: boolean; rating: number | null } | null;
  };
};
