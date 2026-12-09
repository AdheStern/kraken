// src/domain/dashboards/sla-by-customer.ts
// Cumplimiento del SLA por cliente (AGENTS.md §2.7 «reportado por cliente», §6): primera respuesta y resolución de
// los tickets resueltos en el periodo, con los clientes de más incumplimientos primero.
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
};

export function slaByCustomer(
  rows: readonly SlaMeasurementRow[],
): SlaCustomerRow[] {
  const byCustomer = new Map<string, SlaMeasurementRow[]>();
  for (const row of rows)
    byCustomer.set(row.customerId, [
      ...(byCustomer.get(row.customerId) ?? []),
      row,
    ]);
  return [...byCustomer.values()]
    .map((list) => {
      const of = (kind: SlaMeasurementRow["kind"]) =>
        slaCompliance(list.filter((r) => r.kind === kind).map((r) => r.status));
      const firstResponse = of("PRIMERA_RESPUESTA");
      const resolution = of("RESOLUCION");
      return {
        customerId: list[0].customerId,
        customerName: list[0].customerName,
        firstResponse,
        resolution,
        missed: firstResponse.missed + resolution.missed,
      };
    })
    .filter((r) => r.firstResponse.pct !== null || r.resolution.pct !== null)
    .sort(
      (a, b) =>
        b.missed - a.missed ||
        a.customerName.localeCompare(b.customerName, "es"),
    );
}
