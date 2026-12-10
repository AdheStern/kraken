// src/features/tickets/queries/get-incident-form-options.ts
// Catálogos del incidente mayor: las áreas que el usuario gestiona y las tecnologías activas para su ficha; clientes,
// ciudades e ingenieros para crear sus tickets (AGENTS.md §2.6).
import type { SessionUser } from "@/server/authz/roles";
import { prisma } from "@/server/db";
import {
  getTicketFormOptions,
  type TicketFormOptions,
  type TicketOption,
} from "./get-ticket-form-options";

export type IncidentFormOptions = Pick<
  TicketFormOptions,
  "areas" | "customers" | "cities" | "engineers"
> & { technologies: TicketOption[] };

export async function getIncidentFormOptions(
  user: SessionUser,
): Promise<IncidentFormOptions> {
  const [ticketOptions, technologies] = await Promise.all([
    getTicketFormOptions(user),
    prisma.technology.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  const { areas, customers, cities, engineers } = ticketOptions;
  return {
    areas,
    customers,
    cities,
    engineers,
    technologies: technologies.map((t) => ({ id: t.id, label: t.name })),
  };
}
