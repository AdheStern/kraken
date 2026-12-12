// src/features/dashboards/queries/get-customer-filter-options.ts
// Clientes que se pueden elegir en el filtro del tablero de operación: los que tienen tickets o bolsas de horas
// que el usuario ve (AGENTS.md §6, §2.9 "Tableros"), y si existe el cliente interno, que habilita el filtro de
// origen (decisión 2026-12-12). Pasa por scopeTicketQuery y scopeHourBagQuery (regla 7).
import type { SessionUser } from "@/server/authz/roles";
import { scopeHourBagQuery } from "@/server/authz/scope-hour-bag-query";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { prisma } from "@/server/db";
import type { FilterOption } from "./get-filter-options";

export async function getCustomerFilterOptions(
  user: SessionUser,
): Promise<{ customers: FilterOption[]; hasInternal: boolean }> {
  const [customers, internal] = await Promise.all([
    prisma.customer.findMany({
      where: {
        OR: [
          { tickets: { some: scopeTicketQuery(user) } },
          { hourBags: { some: scopeHourBagQuery(user) } },
        ],
      },
      select: { id: true, name: true, acronym: true, isInternal: true },
      orderBy: { name: "asc" },
    }),
    prisma.customer.count({ where: { isInternal: true } }),
  ]);
  return {
    customers: customers.map((c) => ({
      id: c.id,
      label: `${c.acronym ? `${c.name} (${c.acronym})` : c.name}${c.isInternal ? " · interno" : ""}`,
    })),
    hasInternal: internal > 0,
  };
}
