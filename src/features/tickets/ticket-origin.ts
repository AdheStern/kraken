// src/features/tickets/ticket-origin.ts
// De dónde se abrió un ticket: viaja en su URL (?volver=) para que «volver» lleve a esa pantalla con sus filtros
// (AGENTS.md §5 "Horas y tickets", decisión 2026-12-28).

export type TicketOrigin = {
  kind: "list" | "project" | "incident";
  id: string | null;
  href: string;
};

const DEFAULT_ORIGIN: TicketOrigin = {
  kind: "list",
  id: null,
  href: "/tickets",
};

// REGLA: solo estas pantallas; cualquier otra ruta (o un sitio externo) vuelve a /tickets.
const ORIGIN_PATTERN =
  /^\/tickets(?:\/(proyectos|incidentes)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}))?(?:\?[^#\\\s]*)?$/;

export function toTicketHref(
  ticketId: string,
  from?: string,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams(extra);
  if (from && from !== DEFAULT_ORIGIN.href) params.set("volver", from);
  const query = params.toString();
  return `/tickets/${ticketId}${query && `?${query}`}`;
}

export function toOriginPath(basePath: string, query: string): string {
  return query ? `${basePath}?${query}` : basePath;
}

export function parseTicketOrigin(
  raw: string | string[] | undefined,
): TicketOrigin {
  const match = typeof raw === "string" ? ORIGIN_PATTERN.exec(raw) : null;
  if (!match) return DEFAULT_ORIGIN;
  const [href, section, id] = match;
  if (!section || !id) return { kind: "list", id: null, href };
  return { kind: section === "proyectos" ? "project" : "incident", id, href };
}
