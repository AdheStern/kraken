// src/features/dashboards/queries/get-operations-dashboard.ts
// Tablero operativo de un periodo: horas, bolsas en riesgo, contratos por vigencia, SLA (y los que están por vencer), tickets, registros,
// utilización y el uso de las horas vendidas y de los contratos por vigencia por cliente, tecnología y área (§6). Sin montos: lo ve
// también el ingeniero, recortado a lo suyo por los alcances (regla 12).
import type { Clock } from "@/domain/clock";
import { type PeriodRef, resolvePeriod } from "@/domain/dashboards/period";
import { summarizeTermBags } from "@/domain/dashboards/term-bags";
import { listHourBags } from "@/features/hours/queries/list-hour-bags";
import type { SessionUser } from "@/server/authz/roles";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import { getBagAlertSettings } from "@/server/hours/bag-alert-settings";
import type { TicketOrigin } from "../schemas/dashboard-filters";
import type { OperationsDashboard } from "../types";
import { loadCustomerWait } from "./load-customer-wait";
import { loadHoursFlow } from "./load-hours-flow";
import { loadHoursUsage } from "./load-hours-usage";
import { loadSlaWatchlist } from "./load-sla-watchlist";
import { loadTermUsage } from "./load-term-usage";
import { loadTicketKpis } from "./load-ticket-kpis";
import { loadUtilization } from "./load-utilization";

const TOP_BAGS = 5;

export async function getOperationsDashboard(
  user: SessionUser,
  input: {
    period: PeriodRef;
    areaId: string | null;
    cityId: string | null;
    customerId?: string | null;
    origin?: TicketOrigin;
  },
  clock: Clock = systemClock,
): Promise<OperationsDashboard> {
  const period = resolvePeriod(input.period);
  const customerId = input.customerId ?? null;
  const origin = input.origin ?? "CLIENTES";
  const filters = {
    ...input,
    customerId,
    origin,
    start: period.start,
    end: period.end,
  };
  // TRAMPA: un periodo futuro deja la ventana vacía (fin = inicio), no invertida.
  const now = clock.now();
  const end = now < period.end ? now : period.end;
  const window = {
    start: period.start,
    end: end > period.start ? end : period.start,
  };
  const [
    hours,
    tickets,
    utilization,
    bags,
    areaCode,
    hoursUsage,
    termUsage,
    alerts,
    slaWatchlist,
    customerWait,
    internal,
  ] = await Promise.all([
    loadHoursFlow(user, filters),
    loadTicketKpis(user, filters),
    loadUtilization(user, window, input.areaId, customerId),
    listHourBags(user),
    input.areaId
      ? prisma.area.findUnique({
          where: { id: input.areaId },
          select: { code: true },
        })
      : null,
    loadHoursUsage(user, filters),
    loadTermUsage(user, filters),
    getBagAlertSettings(),
    loadSlaWatchlist(user, filters),
    loadCustomerWait(user, filters),
    prisma.customer.findFirst({
      where: { isInternal: true },
      select: { id: true },
    }),
  ]);
  const ofOrigin = (bagCustomerId: string) =>
    customerId
      ? bagCustomerId === customerId
      : origin === "TODOS" ||
        (bagCustomerId === internal?.id) === (origin === "INTERNOS");
  // POR QUÉ: las bolsas en riesgo son una foto de hoy, no del periodo; el filtro de área usa sus códigos.
  const inArea = bags.filter(
    (bag) =>
      (!areaCode || bag.areaCodes.includes(areaCode.code)) &&
      ofOrigin(bag.customerId),
  );
  const atRisk = inArea.filter((bag) => bag.riskGroup === "EN_RIESGO");
  // POR QUÉ: los contratos por vigencia también son una foto de hoy; un contrato con tope agotado sigue vigente.
  const terms = inArea
    .filter(
      (bag) =>
        bag.kind === "VIGENCIA" &&
        (bag.status === "ACTIVA" || bag.status === "AGOTADA"),
    )
    .sort((a, b) => b.consumedMinutes - a.consumedMinutes);
  return {
    periodLabel: period.label,
    hours,
    bagsAtRisk: { count: atRisk.length, top: atRisk.slice(0, TOP_BAGS) },
    termContracts: {
      summary: summarizeTermBags(terms, alerts.riskPct),
      top: terms.slice(0, TOP_BAGS),
    },
    ...tickets,
    slaWatchlist,
    customerWait,
    utilization,
    hoursUsage,
    termUsage,
  };
}
