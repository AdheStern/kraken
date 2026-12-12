// src/domain/sla/customer-sla-report.ts
// Resumen del informe mensual de SLA de un cliente (AGENTS.md §2.7, decisión 2026-12-12): de los tickets resueltos en
// el mes, cuántos midieron cada SLA, cuántos lo cumplieron y el % de cumplimiento.
import { sharePct } from "../dashboards/stats";

type Status = "EN_CURSO" | "PAUSADO" | "CUMPLIDO" | "INCUMPLIDO";

export type SlaReportTicket = {
  firstResponse: Status | null;
  resolution: Status | null;
};

export type SlaCompliance = {
  measured: number;
  met: number;
  breached: number;
  pct: number | null;
};

export type SlaReportSummary = {
  tickets: number;
  firstResponse: SlaCompliance;
  resolution: SlaCompliance;
};

export function summarizeSlaReport(
  tickets: readonly SlaReportTicket[],
): SlaReportSummary {
  return {
    tickets: tickets.length,
    firstResponse: compliance(tickets.map((t) => t.firstResponse)),
    resolution: compliance(tickets.map((t) => t.resolution)),
  };
}

// REGLA: solo cuenta lo ya decidido (cumplido o incumplido); un ticket sin política activa no midió SLA (§2.7).
function compliance(statuses: readonly (Status | null)[]): SlaCompliance {
  const met = statuses.filter((s) => s === "CUMPLIDO").length;
  const breached = statuses.filter((s) => s === "INCUMPLIDO").length;
  return {
    measured: met + breached,
    met,
    breached,
    pct: sharePct(met, met + breached),
  };
}
