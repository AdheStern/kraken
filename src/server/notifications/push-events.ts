// src/server/notifications/push-events.ts
// Eventos de la bandeja que también llegan como push al dispositivo (decisión 2026-12-09): solo los que piden
// una acción. Agregar uno no toca notify() ni push.dispatch (Registry, AGENTS.md §9).
import type { NotificationEvent } from "./events";

export const PUSH_EVENTS: ReadonlySet<NotificationEvent> = new Set([
  "CV_ENVIADO",
  "CV_RECORDATORIO",
  "TICKET_ASIGNADO",
  "TICKET_PROGRAMADO",
  "SLA_ALERTA",
  "SLA_ESCALADO",
  "CONTADOR_OLVIDADO",
  "AJUSTE_SOLICITADO",
  "ACTIVO_SOLICITUD",
  "ACTIVO_BAJA",
  "SOLICITUD_NUEVA",
  "TICKET_ACTIVIDAD_CLIENTE",
  "TICKET_CONFORMIDAD",
  "TICKET_LISTO_PARA_CERRAR",
  "TICKET_RESUELTO_CLIENTE",
  "INCIDENTE_MAYOR",
  "SOLICITUD_ESTADO",
]);
