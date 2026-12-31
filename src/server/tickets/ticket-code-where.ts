// src/server/tickets/ticket-code-where.ts
// Filtro para encontrar tickets por su código o por el «#13» que tenían antes de la nomenclatura (AGENTS.md §2.6).
import type { Prisma } from "@/generated/prisma/client";

export function toTicketCodeWhere(search: string): Prisma.TicketWhereInput[] {
  const text = search.trim();
  const previous = /^#?(\d{1,9})$/.exec(text)?.[1];
  return [
    { code: { contains: text.replace(/^#/, ""), mode: "insensitive" } },
    ...(previous ? [{ previousNumber: Number(previous) }] : []),
  ];
}
