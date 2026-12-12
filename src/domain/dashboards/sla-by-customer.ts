// src/domain/dashboards/sla-by-customer.ts
// Tickets y SLA por cliente (AGENTS.md §2.7 «reportado por cliente», §6): el flujo de tickets del periodo y el
// cumplimiento de primera respuesta y resolución de los resueltos en él, con los de más incumplimientos primero.
import type { CustomerTicketFlow, TicketFlow } from "./ticket-flow";
import { type SlaOutcome, slaCompliance } from "./ticket-kpis";

export type SlaMeasurementRow = {
  customerId: string;
  customerName: string;
  kind: "PRIMERA_RESPUESTA" | "RESOLUCION";
  status: SlaOutcome;
};

type Compliance = ReturnType<typeof slaCompliance>;

export type SlaCustomerRow = {
  customerId: string;
  customerName: string;
  firstResponse: Compliance;
  resolution: Compliance;
  missed: number;
  flow: TicketFlow | null;
};

export function slaByCustomer(
  rows: readonly SlaMeasurementRow[],
  flows: readonly CustomerTicketFlow[] = [],
): SlaCustomerRow[] {
  const names = new Map<string, string>();
  const byCustomer = new Map<string, SlaMeasurementRow[]>();
  for (const row of rows) {
    names.set(row.customerId, row.customerName);
    byCustomer.set(row.customerId, [
      ...(byCustomer.get(row.customerId) ?? []),
      row,
    ]);
  }
  const flowOf = new Map(flows.map((f) => [f.customerId, f.flow]));
  for (const f of flows) names.set(f.customerId, f.customerName);
  return [...names]
    .map(([customerId, customerName]) => {
      const list = byCustomer.get(customerId) ?? [];
      const of = (kind: SlaMeasurementRow["kind"]) =>
        slaCompliance(list.filter((r) => r.kind === kind).map((r) => r.status));
      const firstResponse = of("PRIMERA_RESPUESTA");
      const resolution = of("RESOLUCION");
      const flow = flowOf.get(customerId) ?? null;
      return {
        customerId,
        customerName,
        firstResponse,
        resolution,
        missed: firstResponse.missed + resolution.missed,
        flow: flow && hasActivity(flow) ? flow : null,
      };
    })
    .filter(
      (r) =>
        r.firstResponse.pct !== null ||
        r.resolution.pct !== null ||
        r.flow !== null,
    )
    .sort(
      (a, b) =>
        b.missed - a.missed ||
        (b.flow?.created ?? 0) - (a.flow?.created ?? 0) ||
        a.customerName.localeCompare(b.customerName, "es"),
    );
}

const hasActivity = (flow: TicketFlow) =>
  flow.created > 0 || flow.responded > 0 || flow.resolvedInPeriod > 0;
