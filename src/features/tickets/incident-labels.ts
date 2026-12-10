// src/features/tickets/incident-labels.ts
// Textos de la interfaz del incidente mayor: estado y motivos por los que un ticket no se resuelve con él
// (AGENTS.md §2.6, decisión 2026-12-10).
import type { IncidentSkipReason } from "@/domain/tickets/plan-incident-resolution";
import type { IncidentStatus } from "./incident-types";

export const INCIDENT_STATUS_LABELS: Record<IncidentStatus, string> = {
  ACTIVO: "Activo",
  RESUELTO: "Resuelto",
};

export const SKIP_REASON_LABELS: Record<IncidentSkipReason, string> = {
  YA_RESUELTO: "ya estaba resuelto",
  CERRADO: "está cerrado",
  CANCELADO: "está cancelado",
  SIN_ENCARGADO: "no tiene encargado; asígnalo y resuélvelo desde el ticket",
  SIN_PERMISO: "no lo gestionas; lo resuelve su encargado o su coordinador",
};
