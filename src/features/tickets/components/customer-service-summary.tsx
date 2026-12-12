// src/features/tickets/components/customer-service-summary.tsx
// «Tu servicio» en el Inicio del portal (AGENTS.md §2.11): tickets del mes, % resuelto, tiempos promedio de respuesta
// y resolución y cumplimiento de SLA, con el mes anterior y el siguiente en la URL (`?mes=`). Sin montos.
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { SlaCompliance } from "@/domain/sla/customer-sla-report";
import { formatMinutes } from "@/lib/format-minutes";
import type { CustomerServiceSummary } from "../queries/get-customer-service-summary";

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const pct = (value: number | null) => (value === null ? "—" : `${value}%`);

const time = (value: number | null) =>
  value === null ? "—" : formatMinutes(value);

const slaHint = (c: SlaCompliance) =>
  c.measured === 0
    ? "Sin tickets con SLA resueltos en el mes"
    : `${c.met} de ${count(c.measured, "ticket", "tickets")} a tiempo`;

export function CustomerServiceSummaryCard({
  summary,
}: {
  summary: CustomerServiceSummary;
}) {
  const { flow, sla, period } = summary;
  const tiles: [string, string, string][] = [
    [
      "Tickets del mes",
      String(flow.created),
      `Abiertos en el mes · ${count(flow.cancelled, "cancelado", "cancelados")}`,
    ],
    [
      "% de resolución",
      pct(flow.resolutionPct),
      `${count(flow.resolved, "resuelto", "resueltos")} de los abiertos en el mes`,
    ],
    [
      "Tiempo promedio de respuesta",
      time(flow.avgFirstResponseMinutes),
      `Primera respuesta de ${count(flow.responded, "ticket", "tickets")}`,
    ],
    [
      "Tiempo promedio de resolución",
      time(flow.avgResolutionMinutes),
      count(flow.resolvedInPeriod, "ticket resuelto", "tickets resueltos"),
    ],
    [
      "SLA de primera respuesta",
      pct(sla.firstResponse.pct),
      slaHint(sla.firstResponse),
    ],
    ["SLA de resolución", pct(sla.resolution.pct), slaHint(sla.resolution)],
  ];
  return (
    <section aria-labelledby="tu-servicio" className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="tu-servicio" className="text-sm font-medium">
          Tu servicio en {period.label}
        </h2>
        <nav aria-label="Mes" className="flex items-center gap-1 text-sm">
          <MonthLink month={summary.previousMonth} label="Mes anterior">
            <ChevronLeft className="size-4" aria-hidden />
          </MonthLink>
          {summary.nextMonth && (
            <MonthLink month={summary.nextMonth} label="Mes siguiente">
              <ChevronRight className="size-4" aria-hidden />
            </MonthLink>
          )}
        </nav>
      </div>
      <p className="text-xs text-muted-foreground">
        Los tiempos promedio cuentan horas corridas desde que se abrió el
        ticket; el SLA mide el tiempo de tu contrato.
      </p>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="kr-surface rounded-xl p-4">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
            <dd className="text-xs text-muted-foreground">{hint}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function MonthLink({
  month,
  label,
  children,
}: {
  month: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={`/cliente?mes=${month}`}
      aria-label={label}
      title={label}
      scroll={false}
      className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {children}
    </Link>
  );
}
