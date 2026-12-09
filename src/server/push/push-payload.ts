// src/server/push/push-payload.ts
// Arma lo que muestra el dispositivo: la etiqueta genérica del evento y el enlace, nunca el texto del aviso.
import {
  NOTIFICATION_EVENTS,
  type NotificationEvent,
} from "@/server/notifications/events";

export type PushPayload = { title: string; body: string; url: string };

const FALLBACK_TITLE = "Tienes un aviso nuevo";

// REGLA: la pantalla bloqueada es pública; el título y el cuerpo del aviso llevan clientes, CV o montos y no
// salen del servidor (AGENTS.md §0 regla 12).
export function toPushPayload(
  eventType: string,
  link: string | null,
): PushPayload {
  const title =
    eventType in NOTIFICATION_EVENTS
      ? NOTIFICATION_EVENTS[eventType as NotificationEvent]
      : FALLBACK_TITLE;
  return { title, body: "Ábrelo en Kraken", url: toInternalPath(link) };
}

// TRAMPA: el enlace sale del servidor, pero el service worker abre lo que reciba; solo rutas internas.
function toInternalPath(link: string | null): string {
  if (!link || !link.startsWith("/") || link.startsWith("//")) return "/";
  return link;
}
