// src/features/tickets/incident-types.ts
// Tipos de presentación del incidente mayor (AGENTS.md §2.6, decisión 2026-12-10). Las fechas viajan como ISO.
import type { IncidentSkipReason } from "@/domain/tickets/plan-incident-resolution";
import type { TicketPriority, TicketStatus } from "@/generated/prisma/enums";

export type IncidentStatus = "ACTIVO" | "RESUELTO";

export type MajorIncidentListItem = {
  id: string;
  number: number;
  title: string;
  status: IncidentStatus;
  priority: TicketPriority;
  areaCodes: string[];
  technologyName: string | null;
  tickets: number;
  createdAt: string;
  resolvedAt: string | null;
};

export type IncidentTicketRow = {
  id: string;
  number: number;
  title: string;
  customerName: string;
  status: TicketStatus;
  ownerName: string | null;
  canUnlink: boolean;
};

export type IncidentUpdateView = {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
};

export type IncidentResolutionPreview = {
  resolve: number[];
  skipped: { number: number; reason: IncidentSkipReason }[];
};

export type MajorIncidentDetail = MajorIncidentListItem & {
  publicDescription: string;
  internalNotes: string | null;
  technologyId: string | null;
  areaIds: string[];
  createdByName: string;
  resolvedByName: string | null;
  resolutionSummary: string | null;
  ticketRows: IncidentTicketRow[];
  // Tickets enlazados que el usuario no ve (fuera de su alcance, regla 7): solo se cuentan.
  hiddenTickets: number;
  updates: IncidentUpdateView[];
  canManage: boolean;
  preview: IncidentResolutionPreview;
};

export type LinkableTicket = { id: string; label: string; hint: string };

// Aviso del portal: solo lo público del incidente y los tickets de la propia empresa (§2.11).
export type CustomerIncidentNotice = {
  id: string;
  title: string;
  publicDescription: string;
  latestUpdate: { body: string; createdAt: string } | null;
  tickets: { id: string; number: number; title: string }[];
};
