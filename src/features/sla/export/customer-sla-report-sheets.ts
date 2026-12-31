// src/features/sla/export/customer-sla-report-sheets.ts
// Hojas del informe mensual de SLA de un cliente (AGENTS.md §2.7, decisión 2026-12-12): «Resumen» con el
// cumplimiento del mes y «Tickets» con cada SLA, su motivo de incumplimiento y la espera del cliente. Fechas en hora
// de La Paz (ADR-15); sin montos.
import { summarizeSlaReport } from "@/domain/sla/customer-sla-report";
import { PRIORITY_LABELS } from "@/features/tickets/ticket-labels";
import type { SlaStatus } from "@/generated/prisma/enums";
import type { SheetSpec } from "@/server/dashboards/sheets-to-xlsx";
import type {
  CustomerSlaReport,
  SlaReportClock,
} from "../queries/get-customer-sla-report";
import { BREACH_CAUSE_LABELS } from "../sla-breach-labels";

const STATUS: Record<SlaStatus, string> = {
  EN_CURSO: "En curso",
  PAUSADO: "En pausa",
  CUMPLIDO: "Cumplido",
  INCUMPLIDO: "Incumplido",
};

const dateTime = new Intl.DateTimeFormat("es-BO", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/La_Paz",
});
const toLocal = (at: Date) => dateTime.format(at).replace(",", "");

export function customerSlaReportSheets(
  report: CustomerSlaReport,
): SheetSpec[] {
  const summary = summarizeSlaReport(
    report.rows.map((r) => ({
      firstResponse: r.firstResponse?.status ?? null,
      resolution: r.resolution?.status ?? null,
    })),
  );
  const line = (label: string, c: typeof summary.resolution) => ({
    label,
    measured: c.measured,
    met: c.met,
    breached: c.breached,
    pct: c.pct,
  });
  return [
    {
      name: "Resumen",
      columns: [
        {
          header: `${report.customerName} · ${report.period.label}`,
          key: "label",
          width: 40,
        },
        { header: "Medidos", key: "measured", format: "int" },
        { header: "Cumplidos", key: "met", format: "int" },
        { header: "Incumplidos", key: "breached", format: "int" },
        { header: "% de cumplimiento", key: "pct", format: "pct" },
      ],
      rows: [
        { label: `Tickets resueltos en el mes: ${summary.tickets}` },
        line("Primera respuesta", summary.firstResponse),
        line("Resolución", summary.resolution),
      ],
    },
    {
      name: "Tickets",
      columns: [
        { header: "Código", key: "code", width: 16 },
        { header: "Título", key: "title", width: 44 },
        { header: "Prioridad", key: "priority", width: 11 },
        { header: "Modalidad", key: "modality", width: 10 },
        { header: "Encargado", key: "owner", width: 26 },
        { header: "Creado", key: "created", width: 17 },
        { header: "Programado para", key: "scheduled", width: 17 },
        { header: "Resuelto", key: "resolved", width: 17 },
        ...clockColumns("fr", "Primera respuesta"),
        ...clockColumns("rs", "Resolución"),
        { header: "Motivo del incumplimiento", key: "cause", width: 40 },
        { header: "Min. en espera del cliente", key: "wait", format: "int" },
      ],
      rows: report.rows.map((r) => ({
        code: r.code,
        title: r.title,
        priority: PRIORITY_LABELS[r.priority],
        modality: r.modality === "H8X5" ? "8x5" : "24x7",
        owner: r.ownerName ?? "Sin encargado",
        created: toLocal(r.createdAt),
        scheduled: r.scheduledFor ? toLocal(r.scheduledFor) : null,
        resolved: toLocal(r.resolvedAt),
        ...clockCells("fr", r.firstResponse),
        ...clockCells("rs", r.resolution),
        cause: causeText(r.firstResponse, r.resolution),
        wait: r.waitMinutes,
      })),
    },
  ];
}

function clockColumns(prefix: string, label: string): SheetSpec["columns"] {
  return [
    {
      header: `${label}: objetivo (min)`,
      key: `${prefix}Target`,
      format: "int",
    },
    {
      header: `${label}: transcurrido (min)`,
      key: `${prefix}Elapsed`,
      format: "int",
    },
    { header: `${label}: estado`, key: `${prefix}Status`, width: 12 },
  ];
}

function clockCells(prefix: string, clock: SlaReportClock | null) {
  return {
    [`${prefix}Target`]: clock?.targetMinutes ?? null,
    [`${prefix}Elapsed`]: clock?.elapsedMinutes ?? null,
    [`${prefix}Status`]: clock ? STATUS[clock.status] : "Sin medición",
  };
}

function causeText(...clocks: (SlaReportClock | null)[]): string | null {
  const causes = clocks.flatMap((c) =>
    c?.status === "INCUMPLIDO" && c.breachCause
      ? [
          BREACH_CAUSE_LABELS[c.breachCause] +
            (c.breachNote ? `: ${c.breachNote}` : ""),
        ]
      : [],
  );
  return [...new Set(causes)].join(" / ") || null;
}
