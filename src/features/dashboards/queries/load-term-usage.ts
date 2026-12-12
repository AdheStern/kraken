// src/features/dashboards/queries/load-term-usage.ts
// Uso de los contratos por vigencia activos en el periodo, por cliente, tecnología y área de su línea: tope, lo
// descontado en el periodo y en toda la vigencia (AGENTS.md §2.4, §6, decisión 2026-12-12). Alcance de
// scopeHourBagQuery (regla 7). Sin montos.
import {
  type TermUsageBag,
  termUsageBreakdown,
} from "@/domain/dashboards/term-usage";
import type { MovementTotals } from "@/domain/hours/summarize-bag";
import type { SessionUser } from "@/server/authz/roles";
import { scopeHourBagQuery } from "@/server/authz/scope-hour-bag-query";
import { prisma } from "@/server/db";
import type { TermUsageView } from "../types";
import {
  bagCityFilter,
  customerFilter,
  datedInPeriod,
  type OpsFilters,
} from "./load-hours-flow";

const WITHOUT = "sin";

export async function loadTermUsage(
  user: SessionUser,
  filters: OpsFilters,
): Promise<TermUsageView> {
  const inPeriod = { gte: filters.start, lt: filters.end };
  // POR QUÉ: como las bolsas de horas, entran las vigentes y las que se movieron en el periodo.
  const bags = await prisma.hourBag.findMany({
    where: {
      AND: [
        scopeHourBagQuery(user),
        { kind: "VIGENCIA", createdAt: { lt: filters.end } },
        filters.areaId ? { areas: { some: { areaId: filters.areaId } } } : {},
        bagCityFilter(filters.cityId),
        customerFilter(filters),
        {
          OR: [
            { status: { in: ["ACTIVA", "AGOTADA"] } },
            { movements: { some: { createdAt: inPeriod } } },
          ],
        },
      ],
    },
    select: {
      id: true,
      isUncapped: true,
      customer: { select: { id: true, name: true } },
      cvLine: {
        select: {
          technology: { select: { id: true, name: true } },
          area: { select: { id: true, code: true } },
        },
      },
    },
  });
  const ids = bags.map((b) => b.id);
  const [movements, inThePeriod] = await Promise.all([
    prisma.hourMovement.groupBy({
      by: ["bagId", "kind"],
      where: { bagId: { in: ids } },
      _sum: { minutes: true },
    }),
    prisma.hourMovement.groupBy({
      by: ["bagId"],
      where: {
        AND: [
          { bagId: { in: ids }, kind: { in: ["CONSUMO", "REVERSO"] } },
          datedInPeriod(inPeriod),
        ],
      },
      _sum: { minutes: true },
    }),
  ]);
  const totals = new Map<string, MovementTotals>();
  for (const m of movements)
    totals.set(m.bagId, {
      ...totals.get(m.bagId),
      [m.kind]: m._sum.minutes ?? 0,
    });
  const period = new Map(
    inThePeriod.map((m) => [m.bagId, 0 - (m._sum.minutes ?? 0)]),
  );
  const of = (pick: (b: (typeof bags)[number]) => [string, string]) =>
    bags.map((b): TermUsageBag => {
      const [key, label] = pick(b);
      return {
        key,
        label,
        isUncapped: b.isUncapped,
        totals: totals.get(b.id) ?? {},
        periodMinutes: period.get(b.id) ?? 0,
      };
    });
  return {
    byCustomer: termUsageBreakdown(of((b) => [b.customer.id, b.customer.name])),
    byTechnology: termUsageBreakdown(
      of((b) => {
        const t = b.cvLine.technology;
        return t ? [t.id, t.name] : [WITHOUT, "Sin tecnología"];
      }),
    ),
    byArea: termUsageBreakdown(
      of((b) => {
        const a = b.cvLine.area;
        return a ? [a.id, a.code] : [WITHOUT, "Sin área"];
      }),
    ),
  };
}
