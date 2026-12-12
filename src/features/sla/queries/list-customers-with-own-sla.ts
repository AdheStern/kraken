// src/features/sla/queries/list-customers-with-own-sla.ts
// Clientes con alguna política de SLA propia activa, para enlazarlos desde las políticas generales (AGENTS.md §2.7,
// decisión 2026-12-12). Lo ven quienes editan el SLA; no es un dato de costo.
import { prisma } from "@/server/db";

export async function listCustomersWithOwnSla(): Promise<
  { id: string; name: string; policies: number }[]
> {
  const rows = await prisma.slaPolicy.groupBy({
    by: ["customerId"],
    where: { customerId: { not: null }, isActive: true },
    _count: { _all: true },
  });
  const customers = await prisma.customer.findMany({
    where: {
      id: { in: rows.flatMap((r) => (r.customerId ? [r.customerId] : [])) },
    },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  return customers.map((c) => ({
    ...c,
    policies: rows.find((r) => r.customerId === c.id)?._count._all ?? 0,
  }));
}
